package com.example.data

import com.example.model.CivicAnalyticsSnapshot
import com.example.model.Complaint
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.example.model.DuplicateSuggestion
import com.example.model.PriorityLevel
import java.util.Calendar
import java.util.Locale
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Pure civic intelligence engine for JanSetu 2.0:
 * - Tracking ID formatting
 * - Geospatial Haversine distance calculations
 * - Multi-signal duplicate detection (location proximity, category, text similarity, image match, time window)
 * - Data-driven analytics computation from real complaints (zero fabricated values)
 * - Citizen PII/internal-note stripping for public tracking views
 */
object IssueClusterEngine {

    private const val EARTH_RADIUS_METERS = 6371000.0
    private const val DUPLICATE_PROXIMITY_METERS = 350.0
    private const val DUPLICATE_WINDOW_MS = 14L * 24L * 60L * 60L * 1000L

    fun formatTrackingId(sequenceNumber: Int, year: Int = Calendar.getInstance().get(Calendar.YEAR)): String {
        return String.format(Locale.US, "JS-%d-%04d", year, sequenceNumber.coerceAtLeast(1))
    }

    fun haversineDistanceMeters(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
        val dLat = Math.toRadians(lat2 - lat1)
        val dLon = Math.toRadians(lon2 - lon1)
        val a = sin(dLat / 2).pow(2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) * sin(dLon / 2).pow(2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return EARTH_RADIUS_METERS * c
    }

    fun findPossibleDuplicates(
        existingComplaints: List<Complaint>,
        title: String,
        description: String,
        category: ComplaintCategory,
        locality: String,
        latitude: Double? = null,
        longitude: Double? = null,
        photoUris: List<String> = emptyList(),
        referenceTimestampMs: Long = System.currentTimeMillis(),
        excludeId: String? = null
    ): List<DuplicateSuggestion> {
        val queryTokens = tokenize("$title $description $locality")
        val normalizedPhotos = photoUris.map { it.trim() }.filter { it.isNotEmpty() }.toSet()
        val suggestions = mutableListOf<DuplicateSuggestion>()

        for (comp in existingComplaints) {
            if (excludeId != null && (comp.id == excludeId || comp.docId == excludeId)) continue
            if (comp.status == ComplaintStatus.REJECTED) continue

            val sameCategory = comp.category == category
            val compTokens = tokenize("${comp.title} ${comp.description} ${comp.locality}")
            val intersection = queryTokens.intersect(compTokens)
            val union = queryTokens.union(compTokens)
            val jaccard = if (union.isEmpty()) 0f else intersection.size.toFloat() / union.size.toFloat()

            val localityOverlap = locality.isNotBlank() && comp.locality.isNotBlank() &&
                (comp.locality.contains(locality, ignoreCase = true) ||
                    locality.contains(comp.locality, ignoreCase = true))

            val distanceMeters = if (latitude != null && longitude != null &&
                comp.latitude != null && comp.longitude != null
            ) {
                haversineDistanceMeters(latitude, longitude, comp.latitude, comp.longitude)
            } else null

            val geoClose = distanceMeters != null && distanceMeters <= DUPLICATE_PROXIMITY_METERS
            val photoMatch = normalizedPhotos.isNotEmpty() &&
                comp.allPhotoUris.any { it.trim() in normalizedPhotos }
            val withinTimeWindow = kotlin.math.abs(referenceTimestampMs - comp.createdAt) <= DUPLICATE_WINDOW_MS

            var score = 0f
            val reasons = mutableListOf<String>()

            if (sameCategory) {
                score += 0.25f
            }
            if (distanceMeters != null && distanceMeters <= DUPLICATE_PROXIMITY_METERS) {
                score += 0.35f
                reasons.add("Within ${distanceMeters.toInt()}m radius")
            } else if (localityOverlap) {
                score += 0.25f
                reasons.add("Matching area (${comp.locality})")
            }
            if (jaccard >= 0.15f) {
                score += (jaccard * 0.6f).coerceAtMost(0.35f)
                if (intersection.isNotEmpty()) {
                    reasons.add("Shared terms: ${intersection.take(3).joinToString(", ")}")
                }
            }
            if (photoMatch) {
                score += 0.25f
                reasons.add("Matching evidence photo")
            }
            if (!withinTimeWindow) {
                score *= 0.7f
            }

            val qualifies = (sameCategory && (geoClose || localityOverlap)) ||
                photoMatch ||
                score >= 0.45f

            if (qualifies) {
                val reasonText = if (reasons.isNotEmpty()) {
                    reasons.joinToString(" • ")
                } else {
                    "Similar ${comp.category.displayName} report in ${comp.locality}"
                }
                suggestions.add(
                    DuplicateSuggestion(
                        existingComplaintId = comp.id,
                        existingTitle = comp.title,
                        locality = comp.locality,
                        status = comp.status,
                        similarityReason = reasonText,
                        similarityScore = score.coerceIn(0.1f, 0.99f),
                        clusterId = comp.clusterId
                    )
                )
            }
        }

        return suggestions.sortedByDescending { it.similarityScore }.take(5)
    }

    fun computeAnalytics(complaints: List<Complaint>, activeClusterCount: Int = 0): CivicAnalyticsSnapshot {
        val total = complaints.size
        val submitted = complaints.count { it.status == ComplaintStatus.SUBMITTED }
        val underReview = complaints.count { it.status == ComplaintStatus.UNDER_REVIEW }
        val verified = complaints.count { it.status == ComplaintStatus.VERIFIED }
        val assigned = complaints.count { it.status == ComplaintStatus.ASSIGNED }
        val inProgress = complaints.count { it.status == ComplaintStatus.IN_PROGRESS }
        val resolvedComplaints = complaints.filter { it.status == ComplaintStatus.RESOLVED }
        val resolved = resolvedComplaints.size
        val rejected = complaints.count { it.status == ComplaintStatus.REJECTED }

        val resolutionRatePct = if (total == 0) 0 else ((resolved.toFloat() / total) * 100f).toInt()
        val highCritical = complaints.count {
            it.effectivePriority == PriorityLevel.HIGH || it.effectivePriority == PriorityLevel.CRITICAL
        }
        val highCriticalPct = if (total == 0) 0 else ((highCritical.toFloat() / total) * 100f).toInt()
        val duplicateLinked = complaints.count { !it.duplicateOfId.isNullOrBlank() || !it.clusterId.isNullOrBlank() }

        val avgResolutionHours = if (resolvedComplaints.isEmpty()) {
            null
        } else {
            resolvedComplaints.map { comp ->
                ((comp.updatedAt - comp.createdAt).coerceAtLeast(0L)).toDouble() / 3_600_000.0
            }.average()
        }

        return CivicAnalyticsSnapshot(
            totalComplaints = total,
            submittedCount = submitted,
            underReviewCount = underReview,
            verifiedCount = verified,
            assignedCount = assigned,
            inProgressCount = inProgress,
            resolvedCount = resolved,
            rejectedCount = rejected,
            resolutionRatePct = resolutionRatePct,
            highCriticalCount = highCritical,
            highCriticalPct = highCriticalPct,
            clusterCount = activeClusterCount,
            duplicateLinkedCount = duplicateLinked,
            avgResolutionHours = avgResolutionHours
        )
    }

    /**
     * Strips sensitive citizen contact PII and officer internal notes for public tracking views.
     */
    fun sanitizeForPublicTracking(complaint: Complaint): Complaint {
        return complaint.copy(
            citizenContact = null,
            internalNotes = emptyList(),
            reporterUid = ""
        )
    }

    fun isValidAdminTransition(from: ComplaintStatus, to: ComplaintStatus): Boolean {
        if (from == to) return true
        return when (from) {
            ComplaintStatus.SUBMITTED -> to in setOf(
                ComplaintStatus.UNDER_REVIEW, ComplaintStatus.VERIFIED, ComplaintStatus.ASSIGNED,
                ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED
            )
            ComplaintStatus.UNDER_REVIEW -> to in setOf(
                ComplaintStatus.VERIFIED, ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS,
                ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED
            )
            ComplaintStatus.VERIFIED -> to in setOf(
                ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED
            )
            ComplaintStatus.ASSIGNED -> to in setOf(
                ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED
            )
            ComplaintStatus.IN_PROGRESS -> to in setOf(
                ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED
            )
            ComplaintStatus.RESOLVED -> true // Admin correction allowed
            ComplaintStatus.REJECTED -> true // Admin re-open allowed
        }
    }

    private fun tokenize(input: String): Set<String> {
        return input.lowercase(Locale.ROOT)
            .split(Regex("[^a-z0-9\\u0900-\\u097F]+"))
            .filter { it.length > 2 }
            .toSet()
    }
}
