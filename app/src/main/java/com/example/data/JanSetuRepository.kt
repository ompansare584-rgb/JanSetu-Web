package com.example.data

import android.content.Context
import android.util.Log
import androidx.annotation.VisibleForTesting
import com.example.R
import com.example.auth.JanSetuAuthManager
import com.example.model.AiAnalysisResult
import com.example.model.AuditLogEntry
import com.example.model.CitizenFeedback
import com.example.model.CivicAnnouncement
import com.example.model.CivicDepartment
import com.example.model.ClusterStatus
import com.example.model.Complaint
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.example.model.DuplicateSuggestion
import com.example.model.IssueCluster
import com.example.model.OfficerNote
import com.example.model.PriorityLevel
import com.example.model.TimelineEvent
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.UUID

object JanSetuRepository {
    private const val TAG = "JanSetuRepository"

    private var firestoreDb: FirebaseFirestore? = null
    private val repoScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var syncJob: Job? = null
    private var activeSyncUid: String? = null
    private var activeSyncAdmin: Boolean = false

    private val complaintsState = MutableStateFlow<List<Complaint>>(emptyList())
    val complaints: StateFlow<List<Complaint>> = complaintsState.asStateFlow()

    private val clustersState = MutableStateFlow<List<IssueCluster>>(emptyList())
    val clusters: StateFlow<List<IssueCluster>> = clustersState.asStateFlow()

    private val announcementsState = MutableStateFlow<List<CivicAnnouncement>>(emptyList())
    val announcements: StateFlow<List<CivicAnnouncement>> = announcementsState.asStateFlow()

    private val syncErrorState = MutableStateFlow<String?>(null)
    val syncError: StateFlow<String?> = syncErrorState.asStateFlow()

    private val isLoadingState = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = isLoadingState.asStateFlow()

    private var unitTestCounter = 1

    fun initFirestore(context: Context): FirebaseFirestore {
        val existing = firestoreDb
        if (existing != null) return existing
        val databaseId = context.applicationContext.getString(R.string.firestore_database_id)
        return FirebaseFirestore.getInstance(databaseId).also { firestoreDb = it }
    }

    private fun requireDb(): FirebaseFirestore {
        return firestoreDb ?: throw IllegalStateException(
            "Firestore has not been initialized. Call JanSetuRepository.initFirestore(context) first."
        )
    }

    fun startAuthenticatedSync(uid: String, isAdmin: Boolean) {
        if (uid.isBlank()) return
        if (syncJob?.isActive == true && activeSyncUid == uid && activeSyncAdmin == isAdmin) return

        syncJob?.cancel()
        activeSyncUid = uid
        activeSyncAdmin = isAdmin
        isLoadingState.value = true
        syncErrorState.value = null

        val db = try {
            requireDb()
        } catch (e: Exception) {
            isLoadingState.value = false
            syncErrorState.value = e.localizedMessage ?: "Cloud Firestore not initialized."
            return
        }

        val publicComplaintsFlow = db.collection("complaints")
            .whereEqualTo("isPublic", true)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { parseComplaint(it) }
            }

        val myComplaintsFlow = db.collection("complaints")
            .whereEqualTo("reporterUid", uid)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { parseComplaint(it) }
            }

        val clustersFlow = db.collection("issue_clusters")
            .whereEqualTo("isPublic", true)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { parseIssueCluster(it) }
                    .sortedByDescending { it.updatedAt }
            }

        val announcementsFlow = db.collection("announcements")
            .whereEqualTo("active", true)
            .snapshots()
            .map { snap ->
                snap.documents.map { doc ->
                    CivicAnnouncement(
                        id = doc.id,
                        title = doc.getString("title").orEmpty(),
                        message = doc.getString("message").orEmpty(),
                        createdAt = doc.getTimestamp("createdAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?.toDate()?.time ?: 0L
                    )
                }.sortedByDescending { it.createdAt }
            }

        syncJob = repoScope.launch {
            combine(
                publicComplaintsFlow,
                myComplaintsFlow,
                clustersFlow,
                announcementsFlow
            ) { publicList, myList, clustersList, announcementList ->
                val mergedComplaints = (myList + publicList)
                    .distinctBy { it.docId.ifBlank { it.id } }
                    .sortedByDescending { it.createdAt }
                Triple(mergedComplaints, clustersList, announcementList)
            }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val rootError = firestoreError ?: error
                    if (JanSetuAuthManager.getFirebaseUser()?.uid == uid) {
                        handleFirestoreError(rootError, OperationType.LIST, "complaints")
                        syncErrorState.value = rootError.localizedMessage ?: "Failed to sync civic reports."
                    }
                    isLoadingState.value = false
                }
                .collect { (mergedComplaints, clustersList, announcementList) ->
                    complaintsState.value = mergedComplaints
                    clustersState.value = clustersList
                    announcementsState.value = announcementList
                    isLoadingState.value = false
                    syncErrorState.value = null
                }
        }
    }

    suspend fun stopSync() {
        withContext(NonCancellable) {
            syncJob?.cancel()
            syncJob = null
            activeSyncUid = null
            activeSyncAdmin = false
            complaintsState.value = emptyList()
            clustersState.value = emptyList()
            announcementsState.value = emptyList()
            syncErrorState.value = null
            isLoadingState.value = false
        }
    }

    fun getAllComplaints(): List<Complaint> = complaintsState.value

    fun getComplaintById(idOrDocId: String): Complaint? {
        val trimmed = idOrDocId.trim()
        return complaintsState.value.firstOrNull {
            it.id.equals(trimmed, ignoreCase = true) || it.docId.equals(trimmed, ignoreCase = true)
        }
    }

    fun findPossibleDuplicates(
        title: String,
        description: String,
        category: ComplaintCategory,
        locality: String,
        latitude: Double? = null,
        longitude: Double? = null,
        photoUris: List<String> = emptyList(),
        excludeId: String? = null
    ): List<DuplicateSuggestion> {
        return IssueClusterEngine.findPossibleDuplicates(
            existingComplaints = complaintsState.value,
            title = title,
            description = description,
            category = category,
            locality = locality,
            latitude = latitude,
            longitude = longitude,
            photoUris = photoUris,
            excludeId = excludeId
        )
    }

    fun observeInternalNotes(complaintDocId: String, isAdmin: Boolean): Flow<List<OfficerNote>> {
        if (!isAdmin || complaintDocId.isBlank()) return flowOf(emptyList())
        val db = firestoreDb ?: return flowOf(emptyList())
        val path = "complaints/$complaintDocId/internal_notes"
        return db.collection("complaints").document(complaintDocId)
            .collection("internal_notes")
            .snapshots()
            .map { snap ->
                snap.documents.map { doc ->
                    OfficerNote(
                        id = doc.id,
                        timestamp = doc.getTimestamp("createdAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?.toDate()?.time ?: 0L,
                        author = doc.getString("authorName") ?: "Officer",
                        authorUid = doc.getString("authorUid").orEmpty(),
                        note = doc.getString("note").orEmpty()
                    )
                }.sortedByDescending { it.timestamp }
            }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                handleFirestoreError(firestoreError ?: error, OperationType.LIST, path)
                emit(emptyList())
            }
    }

    fun observeComplaintFeedback(
        complaintDocId: String,
        viewerUid: String,
        isAdmin: Boolean
    ): Flow<CitizenFeedback?> {
        if (complaintDocId.isBlank() || viewerUid.isBlank()) return flowOf(null)
        val db = firestoreDb ?: return flowOf(null)
        val path = "complaints/$complaintDocId/feedback"
        val baseRef = db.collection("complaints").document(complaintDocId).collection("feedback")
        val query = if (isAdmin) baseRef else baseRef.whereEqualTo("reporterUid", viewerUid)
        return query.snapshots()
            .map { snap ->
                snap.documents.firstOrNull()?.let { doc ->
                    CitizenFeedback(
                        id = doc.id,
                        reporterUid = doc.getString("reporterUid").orEmpty(),
                        rating = (doc.get("rating") as? Number)?.toInt() ?: 5,
                        resolvedConfirmed = doc.getBoolean("resolvedConfirmed") ?: true,
                        comment = doc.getString("comment").orEmpty(),
                        createdAt = doc.getTimestamp("createdAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?.toDate()?.time ?: 0L
                    )
                }
            }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                handleFirestoreError(firestoreError ?: error, OperationType.LIST, path)
                emit(null)
            }
    }

    fun observePrivateContact(
        complaintDocId: String,
        viewerUid: String,
        isAdmin: Boolean
    ): Flow<String?> {
        if (complaintDocId.isBlank() || viewerUid.isBlank()) return flowOf(null)
        val db = firestoreDb ?: return flowOf(null)
        val path = "complaints/$complaintDocId/private_contact"
        val baseRef = db.collection("complaints").document(complaintDocId).collection("private_contact")
        val query = if (isAdmin) baseRef else baseRef.whereEqualTo("reporterUid", viewerUid)
        return query.snapshots()
            .map { snap ->
                snap.documents.firstOrNull()?.getString("contactValue")
            }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                handleFirestoreError(firestoreError ?: error, OperationType.LIST, path)
                emit(null)
            }
    }

    fun observeAuditLogs(complaintDocId: String, isAdmin: Boolean): Flow<List<AuditLogEntry>> {
        if (!isAdmin || complaintDocId.isBlank()) return flowOf(emptyList())
        val db = firestoreDb ?: return flowOf(emptyList())
        val path = "complaints/$complaintDocId/audit_logs"
        return db.collection("complaints").document(complaintDocId)
            .collection("audit_logs")
            .snapshots()
            .map { snap ->
                snap.documents.map { doc ->
                    AuditLogEntry(
                        id = doc.id,
                        actorUid = doc.getString("actorUid").orEmpty(),
                        actorName = doc.getString("actorName").orEmpty(),
                        action = doc.getString("action").orEmpty(),
                        details = doc.getString("details").orEmpty(),
                        timestamp = doc.getTimestamp("createdAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?.toDate()?.time ?: 0L
                    )
                }.sortedByDescending { it.timestamp }
            }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                handleFirestoreError(firestoreError ?: error, OperationType.LIST, path)
                emit(emptyList())
            }
    }

    suspend fun submitComplaint(
        title: String,
        description: String,
        category: ComplaintCategory,
        subcategory: String = "",
        locality: String,
        ward: String,
        latitude: Double?,
        longitude: Double?,
        photoUris: List<String>,
        citizenContact: String?,
        aiAnalysis: AiAnalysisResult?,
        context: Context? = null,
        onUploadProgress: (UploadProgress) -> Unit = {}
    ): Result<Complaint> {
        val db = firestoreDb
        val firebaseUser = JanSetuAuthManager.getFirebaseUser()
        val reporterUid = firebaseUser?.uid ?: JanSetuAuthManager.getCurrentUser()?.uid
        if (db == null || reporterUid.isNullOrBlank()) {
            return Result.failure(IllegalStateException("Sign in with Google before submitting a civic report."))
        }

        val cleanTitle = title.trim().take(160)
        val cleanDesc = description.trim().take(2000)
        val cleanLocality = locality.trim().take(240)
        val cleanWard = ward.trim().ifEmpty { "General Ward" }.take(120)
        val rawPhotos = photoUris.map { it.trim() }.filter { it.isNotBlank() }.take(5)

        if (cleanTitle.length < 3 || cleanDesc.length < 10 || cleanLocality.length < 2) {
            return Result.failure(IllegalArgumentException("Title (3+), description (10+), and locality (2+) are required."))
        }

        val nextSeq = (complaintsState.value.size + 1)
        val trackingId = IssueClusterEngine.formatTrackingId(nextSeq) + "-" +
            UUID.randomUUID().toString().take(4).uppercase()
        val docRef = db.collection("complaints").document()
        val now = System.currentTimeMillis()

        val cleanPhotos = if (rawPhotos.any { !JanSetuStorageManager.isRemoteStorageUrl(it) }) {
            val appCtx = context?.applicationContext
                ?: return Result.failure(IllegalStateException("Context is required to upload photo evidence to Firebase Storage."))
            val uploadResult = JanSetuStorageManager.uploadComplaintPhotos(
                context = appCtx,
                reporterUid = reporterUid,
                complaintDocId = docRef.id,
                uris = rawPhotos,
                onProgress = onUploadProgress
            )
            if (uploadResult.isFailure) {
                return Result.failure(
                    uploadResult.exceptionOrNull()
                        ?: IllegalStateException("Photo upload failed. Your complaint was not submitted yet.")
                )
            }
            uploadResult.getOrThrow().filter { it.length <= 950 }.take(5)
        } else {
            rawPhotos.filter { it.length <= 950 }.take(5)
        }

        val suggestedPrio = aiAnalysis?.suggestedPriority?.let { PriorityLevel.fromRaw(it) } ?: PriorityLevel.MEDIUM
        val assignedDept = aiAnalysis?.suggestedDepartment?.takeIf { it.isNotBlank() }?.take(120)
            ?: category.defaultDepartment().displayName

        val initialTimeline = listOf(
            mapOf(
                "id" to UUID.randomUUID().toString(),
                "timestamp" to now,
                "status" to ComplaintStatus.SUBMITTED.name,
                "actor" to (firebaseUser?.displayName ?: "Citizen"),
                "note" to "Complaint registered via JanSetu 2.0 ($trackingId)."
            )
        )

        val aiMap = aiAnalysis?.let {
            mapOf(
                "suggestedCategory" to it.suggestedCategory,
                "issueTitle" to it.issueTitle,
                "summary" to it.summary,
                "detectedProblem" to it.detectedProblem,
                "suggestedPriority" to it.suggestedPriority,
                "priorityReason" to it.priorityReason,
                "safetyImplications" to it.safetyImplications,
                "suggestedDepartment" to it.suggestedDepartment,
                "keywords" to it.keywords.take(8),
                "possibleSafetyConcern" to it.possibleSafetyConcern,
                "missingInformation" to it.missingInformation.take(6),
                "recommendedHumanReviewAction" to it.recommendedHumanReviewAction,
                "imageUnclear" to it.imageUnclear,
                "uncertaintyNote" to it.uncertaintyNote,
                "confidence" to it.confidence.toDouble(),
                "isAiGenerated" to it.isAiGenerated,
                "disclaimer" to it.disclaimer
            )
        }

        val matchingCluster = findMatchingClusterForNewComplaint(category, cleanLocality, latitude, longitude)
        val duplicateCandidates = IssueClusterEngine.findPossibleDuplicates(
            existingComplaints = complaintsState.value,
            title = cleanTitle,
            description = cleanDesc,
            category = category,
            locality = cleanLocality,
            latitude = latitude,
            longitude = longitude,
            photoUris = cleanPhotos
        )

        var linkedClusterId: String? = matchingCluster?.docId
        val linkedDuplicateId: String? = duplicateCandidates.firstOrNull()?.existingComplaintId

        return try {
            // Link or create IssueCluster when related reports match
            if (matchingCluster != null && matchingCluster.docId.isNotBlank()) {
                val updatedIds = (matchingCluster.complaintIds + docRef.id).distinct().take(50)
                val newCount = (matchingCluster.reportCount + 1).coerceAtMost(10000)
                val updatedSeverity = if (suggestedPrio.ordinal > matchingCluster.severity.ordinal) suggestedPrio else matchingCluster.severity
                db.collection("issue_clusters").document(matchingCluster.docId)
                    .update(
                        mapOf(
                            "complaintIds" to updatedIds,
                            "reportCount" to newCount,
                            "severity" to updatedSeverity.name,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
            } else if (duplicateCandidates.isNotEmpty()) {
                val firstMatched = complaintsState.value.firstOrNull { it.id == duplicateCandidates.first().existingComplaintId }
                val clusterRef = db.collection("issue_clusters").document()
                val memberIds = listOfNotNull(firstMatched?.docId?.ifBlank { firstMatched.id }, docRef.id).distinct()
                val clusterCode = "CL-${category.name.take(4)}-${UUID.randomUUID().toString().take(6).uppercase()}"
                val clusterPayload = mutableMapOf<String, Any>(
                    "clusterCode" to clusterCode,
                    "title" to "${category.displayName} cluster near $cleanLocality".take(160),
                    "category" to category.name,
                    "areaLabel" to cleanLocality.take(200),
                    "ward" to cleanWard,
                    "complaintIds" to memberIds,
                    "reportCount" to memberIds.size,
                    "severity" to suggestedPrio.name,
                    "status" to ClusterStatus.OPEN.name,
                    "isPublic" to true,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (latitude != null && longitude != null) {
                    clusterPayload["centroidLat"] = latitude
                    clusterPayload["centroidLng"] = longitude
                }
                clusterRef.set(clusterPayload).await()
                linkedClusterId = clusterRef.id
            }

            val rawPayload = mutableMapOf<String, Any?>(
                "trackingId" to trackingId,
                "reporterUid" to reporterUid,
                "title" to cleanTitle,
                "description" to cleanDesc,
                "category" to category.name,
                "subcategory" to subcategory.trim().takeIf { it.isNotBlank() }?.take(100),
                "locality" to cleanLocality,
                "ward" to cleanWard,
                "latitude" to latitude,
                "longitude" to longitude,
                "photoUris" to cleanPhotos,
                "status" to ComplaintStatus.SUBMITTED.name,
                "suggestedPriority" to suggestedPrio.name,
                "assignedDepartment" to assignedDept,
                "clusterId" to linkedClusterId,
                "duplicateOfId" to linkedDuplicateId,
                "isPublic" to true,
                "aiAnalysis" to aiMap,
                "timeline" to initialTimeline,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )

            @Suppress("UNCHECKED_CAST")
            val sanitizedPayload = rawPayload.filterValues { it != null } as Map<String, Any>
            docRef.set(sanitizedPayload).await()

            val cleanContact = citizenContact?.trim()?.take(200)
            if (!cleanContact.isNullOrBlank() && cleanContact.length >= 3) {
                docRef.collection("private_contact").document("contact_01").set(
                    mapOf(
                        "reporterUid" to reporterUid,
                        "contactValue" to cleanContact,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }

            val created = Complaint(
                id = trackingId,
                docId = docRef.id,
                reporterUid = reporterUid,
                title = cleanTitle,
                description = cleanDesc,
                category = category,
                subcategory = subcategory,
                locality = cleanLocality,
                ward = cleanWard,
                latitude = latitude,
                longitude = longitude,
                photoUri = cleanPhotos.firstOrNull(),
                photoUris = cleanPhotos,
                status = ComplaintStatus.SUBMITTED,
                suggestedPriority = suggestedPrio,
                assignedDepartment = assignedDept,
                clusterId = linkedClusterId,
                duplicateOfId = linkedDuplicateId,
                aiAnalysis = aiAnalysis,
                timeline = listOf(
                    TimelineEvent(
                        id = UUID.randomUUID().toString(),
                        timestamp = now,
                        status = ComplaintStatus.SUBMITTED,
                        actor = firebaseUser?.displayName ?: "Citizen",
                        note = "Complaint registered via JanSetu 2.0 ($trackingId)."
                    )
                ),
                createdAt = now,
                updatedAt = now
            )
            Result.success(created)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateStatus(
        idOrDocId: String,
        newStatus: ComplaintStatus,
        actor: String = "Municipal Administrator",
        note: String,
        resolutionPhotoUri: String? = null,
        rejectionReason: String? = null,
        context: Context? = null,
        onUploadProgress: (UploadProgress) -> Unit = {}
    ): Result<Unit> {
        val complaint = getComplaintById(idOrDocId)
            ?: return Result.failure(IllegalArgumentException("Complaint not found: $idOrDocId"))
        val docKey = complaint.docId.ifBlank { complaint.id }
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        val actorUid = JanSetuAuthManager.getFirebaseUser()?.uid
            ?: return Result.failure(IllegalStateException("Authentication required."))

        if (!IssueClusterEngine.isValidAdminTransition(complaint.status, newStatus)) {
            return Result.failure(IllegalArgumentException("Invalid transition from ${complaint.status} to $newStatus"))
        }

        val cleanReason = rejectionReason?.trim()?.take(500)
        if (newStatus == ComplaintStatus.REJECTED && (cleanReason.isNullOrBlank() || cleanReason.length < 5)) {
            return Result.failure(IllegalArgumentException("Rejection reason (at least 5 characters) is required."))
        }

        val resolvedPhotoUrl: String? = if (!resolutionPhotoUri.isNullOrBlank()) {
            if (JanSetuStorageManager.isRemoteStorageUrl(resolutionPhotoUri)) {
                resolutionPhotoUri.trim()
            } else {
                val appCtx = context?.applicationContext
                    ?: return Result.failure(IllegalStateException("Context is required to upload resolution photo."))
                val uploadRes = JanSetuStorageManager.uploadResolutionPhoto(
                    context = appCtx,
                    complaintDocId = docKey,
                    uriString = resolutionPhotoUri,
                    onProgress = onUploadProgress
                )
                if (uploadRes.isFailure) {
                    return Result.failure(
                        uploadRes.exceptionOrNull()
                            ?: IllegalStateException("Failed uploading resolution evidence photo.")
                    )
                }
                uploadRes.getOrThrow()
            }
        } else {
            null
        }

        val now = System.currentTimeMillis()
        val effectiveNote = note.trim().ifBlank { "Status updated to ${newStatus.displayName}" }.take(1000)
        val updatedTimeline = complaint.timeline + TimelineEvent(
            id = UUID.randomUUID().toString(),
            timestamp = now,
            status = newStatus,
            actor = actor,
            note = effectiveNote
        )

        val updates = mutableMapOf<String, Any?>(
            "status" to newStatus.name,
            "timeline" to timelineToList(updatedTimeline),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (!resolvedPhotoUrl.isNullOrBlank() && resolvedPhotoUrl.length <= 1000) {
            updates["resolutionPhotoUri"] = resolvedPhotoUrl
        }
        if (newStatus == ComplaintStatus.RESOLVED) {
            updates["resolutionNote"] = effectiveNote
        }
        if (newStatus == ComplaintStatus.REJECTED) {
            updates["rejectionReason"] = cleanReason
        }

        @Suppress("UNCHECKED_CAST")
        val sanitizedUpdates = updates.filterValues { it != null } as Map<String, Any>
        val docPath = "complaints/$docKey"

        return try {
            db.collection("complaints").document(docKey).update(sanitizedUpdates).await()
            writeAuditLog(db, docKey, actorUid, actor, "STATUS_${newStatus.name}", effectiveNote)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun overridePriority(
        idOrDocId: String,
        newPriority: PriorityLevel,
        actor: String = "Ward Officer",
        reason: String
    ): Result<Unit> {
        val complaint = getComplaintById(idOrDocId)
            ?: return Result.failure(IllegalArgumentException("Complaint not found"))
        val docKey = complaint.docId.ifBlank { complaint.id }
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        val actorUid = JanSetuAuthManager.getFirebaseUser()?.uid
            ?: return Result.failure(IllegalStateException("Authentication required."))

        val now = System.currentTimeMillis()
        val details = "Priority updated from ${complaint.effectivePriority.displayName} to ${newPriority.displayName}. Reason: ${reason.ifBlank { "Officer assessment" }}"
        val updatedTimeline = complaint.timeline + TimelineEvent(
            id = UUID.randomUUID().toString(),
            timestamp = now,
            status = complaint.status,
            actor = actor,
            note = details
        )

        return try {
            db.collection("complaints").document(docKey).update(
                mapOf(
                    "officerPriorityOverride" to newPriority.name,
                    "timeline" to timelineToList(updatedTimeline),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog(db, docKey, actorUid, actor, "PRIORITY_OVERRIDE", details)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "complaints/$docKey")
            Result.failure(e)
        }
    }

    suspend fun reassignDepartment(
        idOrDocId: String,
        newDepartment: CivicDepartment,
        actor: String = "Municipal Administrator",
        note: String = ""
    ): Result<Unit> {
        val complaint = getComplaintById(idOrDocId)
            ?: return Result.failure(IllegalArgumentException("Complaint not found"))
        val docKey = complaint.docId.ifBlank { complaint.id }
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        val actorUid = JanSetuAuthManager.getFirebaseUser()?.uid
            ?: return Result.failure(IllegalStateException("Authentication required."))

        val now = System.currentTimeMillis()
        val details = buildString {
            append("Assigned to ${newDepartment.displayName}.")
            if (note.isNotBlank()) append(" ${note.trim()}")
        }
        val nextStatus = if (complaint.status == ComplaintStatus.SUBMITTED ||
            complaint.status == ComplaintStatus.UNDER_REVIEW ||
            complaint.status == ComplaintStatus.VERIFIED
        ) ComplaintStatus.ASSIGNED else complaint.status

        val updatedTimeline = complaint.timeline + TimelineEvent(
            id = UUID.randomUUID().toString(),
            timestamp = now,
            status = nextStatus,
            actor = actor,
            note = details
        )

        return try {
            db.collection("complaints").document(docKey).update(
                mapOf(
                    "assignedDepartment" to newDepartment.displayName,
                    "status" to nextStatus.name,
                    "timeline" to timelineToList(updatedTimeline),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog(db, docKey, actorUid, actor, "DEPARTMENT_ASSIGN", details)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "complaints/$docKey")
            Result.failure(e)
        }
    }

    suspend fun overrideCategory(
        idOrDocId: String,
        newCategory: ComplaintCategory,
        newSubcategory: String = "",
        actor: String = "Municipal Administrator"
    ): Result<Unit> {
        val complaint = getComplaintById(idOrDocId)
            ?: return Result.failure(IllegalArgumentException("Complaint not found"))
        val docKey = complaint.docId.ifBlank { complaint.id }
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        val actorUid = JanSetuAuthManager.getFirebaseUser()?.uid
            ?: return Result.failure(IllegalStateException("Authentication required."))

        val now = System.currentTimeMillis()
        val details = "Category corrected from ${complaint.category.displayName} to ${newCategory.displayName}."
        val updatedTimeline = complaint.timeline + TimelineEvent(
            id = UUID.randomUUID().toString(),
            timestamp = now,
            status = complaint.status,
            actor = actor,
            note = details
        )

        val updates = mutableMapOf<String, Any>(
            "category" to newCategory.name,
            "assignedDepartment" to newCategory.defaultDepartment().displayName,
            "timeline" to timelineToList(updatedTimeline),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (newSubcategory.isNotBlank()) {
            updates["subcategory"] = newSubcategory.trim().take(100)
        }

        return try {
            db.collection("complaints").document(docKey).update(updates).await()
            writeAuditLog(db, docKey, actorUid, actor, "CATEGORY_OVERRIDE", details)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "complaints/$docKey")
            Result.failure(e)
        }
    }

    suspend fun addOfficerNote(
        idOrDocId: String,
        author: String = "Ward Inspector",
        note: String
    ): Result<Unit> {
        val complaint = getComplaintById(idOrDocId)
            ?: return Result.failure(IllegalArgumentException("Complaint not found"))
        val docKey = complaint.docId.ifBlank { complaint.id }
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        val actorUid = JanSetuAuthManager.getFirebaseUser()?.uid
            ?: return Result.failure(IllegalStateException("Authentication required."))

        val cleanNote = note.trim().take(1500)
        if (cleanNote.length < 2) {
            return Result.failure(IllegalArgumentException("Internal note must be at least 2 characters."))
        }

        val noteRef = db.collection("complaints").document(docKey)
            .collection("internal_notes").document()

        return try {
            noteRef.set(
                mapOf(
                    "authorUid" to actorUid,
                    "authorName" to author.take(100).ifBlank { "Municipal Officer" },
                    "note" to cleanNote,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, noteRef.path)
            Result.failure(e)
        }
    }

    suspend fun addCitizenFeedback(
        idOrDocId: String,
        rating: Int,
        resolvedConfirmed: Boolean,
        comment: String
    ): Result<Unit> {
        val complaint = getComplaintById(idOrDocId)
            ?: return Result.failure(IllegalArgumentException("Complaint not found"))
        val docKey = complaint.docId.ifBlank { complaint.id }
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        val uid = JanSetuAuthManager.getFirebaseUser()?.uid
            ?: return Result.failure(IllegalStateException("Authentication required."))

        if (complaint.status != ComplaintStatus.RESOLVED) {
            return Result.failure(IllegalStateException("Feedback is only enabled once the issue is Resolved."))
        }

        val feedbackRef = db.collection("complaints").document(docKey)
            .collection("feedback").document("citizen_feedback")

        val payload = mutableMapOf<String, Any>(
            "reporterUid" to uid,
            "rating" to rating.coerceIn(1, 5),
            "resolvedConfirmed" to resolvedConfirmed,
            "createdAt" to FieldValue.serverTimestamp()
        )
        val cleanComment = comment.trim().take(600)
        if (cleanComment.isNotEmpty()) {
            payload["comment"] = cleanComment
        }

        return try {
            feedbackRef.set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, feedbackRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateClusterStatus(
        clusterDocId: String,
        newStatus: ClusterStatus
    ): Result<Unit> {
        val db = firestoreDb ?: return Result.failure(IllegalStateException("Firestore not initialized"))
        if (clusterDocId.isBlank()) return Result.failure(IllegalArgumentException("Cluster ID missing"))
        val path = "issue_clusters/$clusterDocId"
        return try {
            db.collection("issue_clusters").document(clusterDocId).update(
                mapOf(
                    "status" to newStatus.name,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    private suspend fun writeAuditLog(
        db: FirebaseFirestore,
        complaintDocId: String,
        actorUid: String,
        actorName: String,
        action: String,
        details: String
    ) {
        val logRef = db.collection("complaints").document(complaintDocId)
            .collection("audit_logs").document()
        try {
            logRef.set(
                mapOf(
                    "actorUid" to actorUid,
                    "actorName" to actorName.take(100).ifBlank { "Administrator" },
                    "action" to action.take(100),
                    "details" to details.take(1000).ifBlank { action },
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, logRef.path)
        }
    }

    private fun findMatchingClusterForNewComplaint(
        category: ComplaintCategory,
        locality: String,
        lat: Double?,
        lng: Double?
    ): IssueCluster? {
        return clustersState.value.firstOrNull { cluster ->
            if (cluster.status == ClusterStatus.DISMISSED || cluster.status == ClusterStatus.RESOLVED) return@firstOrNull false
            if (cluster.category != category) return@firstOrNull false
            val geoClose = lat != null && lng != null && cluster.centroidLat != null && cluster.centroidLng != null &&
                IssueClusterEngine.haversineDistanceMeters(lat, lng, cluster.centroidLat, cluster.centroidLng) <= 400.0
            val areaOverlap = locality.isNotBlank() && cluster.areaLabel.isNotBlank() &&
                (cluster.areaLabel.contains(locality, ignoreCase = true) ||
                    locality.contains(cluster.areaLabel, ignoreCase = true))
            geoClose || areaOverlap
        }
    }

    private fun timelineToList(events: List<TimelineEvent>): List<Map<String, Any>> {
        return events.takeLast(50).map { ev ->
            mapOf(
                "id" to ev.id,
                "timestamp" to ev.timestamp,
                "status" to ev.status.name,
                "actor" to ev.actor,
                "note" to ev.note
            )
        }
    }

    private fun parseComplaint(doc: DocumentSnapshot): Complaint? {
        return try {
            val trackingId = doc.getString("trackingId") ?: doc.id
            val category = ComplaintCategory.fromRaw(doc.getString("category"))
            val status = ComplaintStatus.fromRaw(doc.getString("status"))
            val suggestedPrio = PriorityLevel.fromRaw(doc.getString("suggestedPriority"))
            val overridePrio = doc.getString("officerPriorityOverride")?.let { PriorityLevel.fromRaw(it) }
            val createdMs = doc.getTimestamp("createdAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?.toDate()?.time ?: System.currentTimeMillis()
            val updatedMs = doc.getTimestamp("updatedAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?.toDate()?.time ?: createdMs

            val photos = (doc.get("photoUris") as? List<*>)
                ?.mapNotNull { it as? String }
                ?.filter { it.isNotBlank() }
                .orEmpty()

            @Suppress("UNCHECKED_CAST")
            val aiMap = doc.get("aiAnalysis") as? Map<String, Any?>
            val aiAnalysis = aiMap?.let { m ->
                AiAnalysisResult(
                    suggestedCategory = (m["suggestedCategory"] as? String).orEmpty(),
                    issueTitle = (m["issueTitle"] as? String).orEmpty(),
                    summary = (m["summary"] as? String).orEmpty(),
                    detectedProblem = (m["detectedProblem"] as? String).orEmpty(),
                    suggestedPriority = (m["suggestedPriority"] as? String) ?: suggestedPrio.displayName,
                    priorityReason = (m["priorityReason"] as? String).orEmpty(),
                    safetyImplications = (m["safetyImplications"] as? String).orEmpty(),
                    suggestedDepartment = (m["suggestedDepartment"] as? String).orEmpty(),
                    keywords = (m["keywords"] as? List<*>)?.mapNotNull { it as? String }.orEmpty(),
                    possibleSafetyConcern = m["possibleSafetyConcern"] as? Boolean ?: false,
                    missingInformation = (m["missingInformation"] as? List<*>)?.mapNotNull { it as? String }.orEmpty(),
                    recommendedHumanReviewAction = (m["recommendedHumanReviewAction"] as? String)
                        ?: "Human review required before dispatch",
                    imageUnclear = m["imageUnclear"] as? Boolean ?: false,
                    uncertaintyNote = (m["uncertaintyNote"] as? String).orEmpty(),
                    confidence = (m["confidence"] as? Number)?.toFloat() ?: 0.85f,
                    isAiGenerated = m["isAiGenerated"] as? Boolean ?: true,
                    disclaimer = (m["disclaimer"] as? String) ?: "AI-generated suggestion — requires human review"
                )
            }

            val timelineList = (doc.get("timeline") as? List<*>)?.mapNotNull { entry ->
                val map = entry as? Map<*, *> ?: return@mapNotNull null
                val rawTs = map["timestamp"]
                val ts = when (rawTs) {
                    is Number -> rawTs.toLong()
                    is Timestamp -> rawTs.toDate().time
                    else -> createdMs
                }
                TimelineEvent(
                    id = (map["id"] as? String).orEmpty(),
                    timestamp = ts,
                    status = ComplaintStatus.fromRaw(map["status"] as? String),
                    actor = (map["actor"] as? String).orEmpty(),
                    note = (map["note"] as? String).orEmpty()
                )
            }.orEmpty()

            Complaint(
                id = trackingId,
                docId = doc.id,
                reporterUid = doc.getString("reporterUid").orEmpty(),
                title = doc.getString("title").orEmpty(),
                description = doc.getString("description").orEmpty(),
                category = category,
                subcategory = doc.getString("subcategory").orEmpty(),
                locality = doc.getString("locality").orEmpty(),
                ward = doc.getString("ward") ?: "General Ward",
                latitude = doc.getDouble("latitude"),
                longitude = doc.getDouble("longitude"),
                photoUri = photos.firstOrNull(),
                photoUris = photos,
                resolutionPhotoUri = doc.getString("resolutionPhotoUri"),
                status = status,
                rejectionReason = doc.getString("rejectionReason"),
                suggestedPriority = suggestedPrio,
                officerPriorityOverride = overridePrio,
                assignedDepartment = doc.getString("assignedDepartment") ?: category.defaultDepartment().displayName,
                clusterId = doc.getString("clusterId"),
                duplicateOfId = doc.getString("duplicateOfId"),
                aiAnalysis = aiAnalysis,
                timeline = timelineList,
                resolutionNote = doc.getString("resolutionNote"),
                createdAt = createdMs,
                updatedAt = updatedMs,
                isDemoSeed = false
            )
        } catch (e: Exception) {
            Log.e(TAG, "Failed parsing complaint ${doc.id}", e)
            null
        }
    }

    private fun parseIssueCluster(doc: DocumentSnapshot): IssueCluster? {
        return try {
            val createdMs = doc.getTimestamp("createdAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?.toDate()?.time ?: System.currentTimeMillis()
            val updatedMs = doc.getTimestamp("updatedAt", DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?.toDate()?.time ?: createdMs

            IssueCluster(
                docId = doc.id,
                clusterCode = doc.getString("clusterCode") ?: doc.id,
                title = doc.getString("title").orEmpty(),
                category = ComplaintCategory.fromRaw(doc.getString("category")),
                areaLabel = doc.getString("areaLabel").orEmpty(),
                ward = doc.getString("ward").orEmpty(),
                centroidLat = doc.getDouble("centroidLat"),
                centroidLng = doc.getDouble("centroidLng"),
                complaintIds = (doc.get("complaintIds") as? List<*>)?.mapNotNull { it as? String }.orEmpty(),
                reportCount = (doc.get("reportCount") as? Number)?.toInt() ?: 1,
                severity = PriorityLevel.fromRaw(doc.getString("severity")),
                status = ClusterStatus.fromRaw(doc.getString("status")),
                createdAt = createdMs,
                updatedAt = updatedMs
            )
        } catch (e: Exception) {
            Log.e(TAG, "Failed parsing cluster ${doc.id}", e)
            null
        }
    }

    @VisibleForTesting
    internal fun seedInMemoryForUnitTest(
        items: List<Complaint>,
        clusterItems: List<IssueCluster> = emptyList()
    ) {
        complaintsState.value = items
        clustersState.value = clusterItems
        unitTestCounter = items.size + 1
    }

    @VisibleForTesting
    internal fun submitInMemoryForUnitTest(
        title: String,
        description: String,
        category: ComplaintCategory,
        locality: String,
        ward: String,
        latitude: Double?,
        longitude: Double?,
        photoUri: String?,
        citizenContact: String?,
        aiAnalysis: AiAnalysisResult?
    ): Complaint {
        val nextId = IssueClusterEngine.formatTrackingId(unitTestCounter++)
        val now = System.currentTimeMillis()
        val created = Complaint(
            id = nextId,
            docId = nextId,
            reporterUid = "test_user",
            title = title,
            description = description,
            category = category,
            locality = locality,
            ward = ward,
            latitude = latitude,
            longitude = longitude,
            photoUri = photoUri,
            photoUris = listOfNotNull(photoUri),
            status = ComplaintStatus.SUBMITTED,
            suggestedPriority = PriorityLevel.fromRaw(aiAnalysis?.suggestedPriority),
            assignedDepartment = category.defaultDepartment().displayName,
            aiAnalysis = aiAnalysis,
            timeline = listOf(
                TimelineEvent(UUID.randomUUID().toString(), now, ComplaintStatus.SUBMITTED, "Citizen", "Submitted")
            ),
            citizenContact = citizenContact,
            createdAt = now,
            updatedAt = now
        )
        complaintsState.value = listOf(created) + complaintsState.value
        return created
    }

    @VisibleForTesting
    internal fun resetForUnitTest() {
        complaintsState.value = emptyList()
        clustersState.value = emptyList()
        announcementsState.value = emptyList()
        unitTestCounter = 1
    }
}
