package com.example.model

enum class ComplaintCategory(
    val displayName: String,
    val hindiName: String,
    val marathiName: String,
    val subcategories: List<String>
) {
    ROADS(
        displayName = "Road Infrastructure",
        hindiName = "सड़क अवसंरचना",
        marathiName = "रस्ते पायाभूत सुविधा",
        subcategories = listOf(
            "Potholes",
            "Damaged roads",
            "Broken footpaths",
            "Damaged road dividers",
            "Missing road signs"
        )
    ),
    SANITATION(
        displayName = "Sanitation & Waste",
        hindiName = "स्वच्छता और कचरा प्रबंधन",
        marathiName = "स्वच्छता आणि कचरा व्यवस्थापन",
        subcategories = listOf(
            "Garbage accumulation",
            "Overflowing garbage bins",
            "Illegal dumping",
            "Public cleanliness issues"
        )
    ),
    WATER_DRAINAGE(
        displayName = "Water & Drainage",
        hindiName = "जल आपूर्ति और निकासी",
        marathiName = "पाणीपुरवठा आणि निचरा",
        subcategories = listOf(
            "Water leakage",
            "Blocked drains",
            "Waterlogging",
            "Damaged drainage covers",
            "Public water supply problems"
        )
    ),
    ELECTRICITY(
        displayName = "Electricity & Streetlights",
        hindiName = "बिजली और स्ट्रीट लाइट",
        marathiName = "वीज आणि पथदिवे",
        subcategories = listOf(
            "Non-functional streetlights",
            "Exposed electrical wires",
            "Damaged public electrical infrastructure"
        )
    ),
    PUBLIC_SPACES(
        displayName = "Public Spaces & Facilities",
        hindiName = "सार्वजनिक स्थान और सुविधाएं",
        marathiName = "सार्वजनिक ठिकाणे आणि सुविधा",
        subcategories = listOf(
            "Damaged parks",
            "Broken benches",
            "Damaged public toilets",
            "Unsafe public spaces"
        )
    ),
    OTHER(
        displayName = "Other Civic Issues",
        hindiName = "अन्य नागरिक मुद्दे",
        marathiName = "इतर नागरी समस्या",
        subcategories = listOf(
            "Public safety hazard",
            "Civic signage issue",
            "Other urban infrastructure"
        )
    );

    fun getLocalizedName(lang: String): String = when (lang) {
        "hi" -> hindiName
        "mr" -> marathiName
        else -> displayName
    }

    fun defaultDepartment(): CivicDepartment = when (this) {
        ROADS -> CivicDepartment.ROADS_INFRA
        SANITATION -> CivicDepartment.SANITATION_WASTE
        WATER_DRAINAGE -> CivicDepartment.WATER_DRAINAGE
        ELECTRICITY -> CivicDepartment.ELECTRICAL_INFRA
        PUBLIC_SPACES -> CivicDepartment.PUBLIC_FACILITIES
        OTHER -> CivicDepartment.GENERAL_ADMIN
    }

    companion object {
        fun fromRaw(raw: String?): ComplaintCategory {
            if (raw.isNullOrBlank()) return OTHER
            val normalized = raw.trim().uppercase()
            return when (normalized) {
                "ROADS", "ROAD INFRASTRUCTURE", "ROADS & POTHOLES" -> ROADS
                "SANITATION", "GARBAGE", "SANITATION & WASTE", "SANITATION AND WASTE MANAGEMENT", "GARBAGE & WASTE" -> SANITATION
                "WATER_DRAINAGE", "WATER", "DRAINAGE", "WATER & DRAINAGE", "WATER SUPPLY AND DRAINAGE", "WATER LEAKAGE", "DRAINAGE & SEWAGE" -> WATER_DRAINAGE
                "ELECTRICITY", "STREETLIGHT", "ELECTRICITY & STREETLIGHTS", "ELECTRICITY AND STREET INFRASTRUCTURE", "STREETLIGHTS" -> ELECTRICITY
                "PUBLIC_SPACES", "PUBLIC SPACES & FACILITIES", "PUBLIC SPACES AND FACILITIES" -> PUBLIC_SPACES
                else -> entries.firstOrNull {
                    it.name.equals(normalized, ignoreCase = true) ||
                        it.displayName.equals(raw.trim(), ignoreCase = true)
                } ?: OTHER
            }
        }
    }
}

enum class CivicDepartment(val displayName: String, val code: String) {
    ROADS_INFRA("Roads & Infrastructure", "ROADS_INFRA"),
    SANITATION_WASTE("Sanitation & Waste Management", "SANITATION_WASTE"),
    WATER_DRAINAGE("Water Supply & Drainage", "WATER_DRAINAGE"),
    ELECTRICAL_INFRA("Electrical Infrastructure", "ELECTRICAL_INFRA"),
    PUBLIC_FACILITIES("Public Facilities", "PUBLIC_FACILITIES"),
    GENERAL_ADMIN("Municipal Civic Administration", "GENERAL_ADMIN");

    companion object {
        fun fromRaw(raw: String?): CivicDepartment {
            if (raw.isNullOrBlank()) return GENERAL_ADMIN
            return entries.firstOrNull {
                it.code.equals(raw.trim(), ignoreCase = true) ||
                    it.displayName.equals(raw.trim(), ignoreCase = true)
            } ?: GENERAL_ADMIN
        }
    }
}

enum class ComplaintStatus(val displayName: String, val hindiName: String, val marathiName: String) {
    SUBMITTED("Submitted", "दर्ज की गई", "नोंदवले"),
    UNDER_REVIEW("Under Review", "समीक्षाधीन", "पडताळणी सुरू"),
    VERIFIED("Verified", "सत्यापित", "पडताळणी पूर्ण"),
    ASSIGNED("Assigned", "विभाग नियुक्त", "नियुक्त"),
    IN_PROGRESS("In Progress", "प्रगति पर", "प्रगतीपथावर"),
    RESOLVED("Resolved", "निराकरण हुआ", "निकाली काढले"),
    REJECTED("Rejected", "अस्वीकृत", "नाकारले");

    fun getLocalizedName(lang: String): String = when (lang) {
        "hi" -> hindiName
        "mr" -> marathiName
        else -> displayName
    }

    companion object {
        fun fromRaw(raw: String?): ComplaintStatus {
            if (raw.isNullOrBlank()) return SUBMITTED
            return entries.firstOrNull {
                it.name.equals(raw.trim(), ignoreCase = true) ||
                    it.displayName.equals(raw.trim(), ignoreCase = true)
            } ?: SUBMITTED
        }
    }
}

enum class PriorityLevel(val displayName: String, val hindiName: String, val marathiName: String) {
    LOW("Low", "निम्न", "कमी"),
    MEDIUM("Medium", "मध्यम", "मध्यम"),
    HIGH("High", "उच्च", "उच्च"),
    CRITICAL("Critical", "अति गंभीर", "अति गंभीर");

    fun getLocalizedName(lang: String): String = when (lang) {
        "hi" -> hindiName
        "mr" -> marathiName
        else -> displayName
    }

    companion object {
        fun fromRaw(raw: String?): PriorityLevel {
            if (raw.isNullOrBlank()) return MEDIUM
            return entries.firstOrNull {
                it.name.equals(raw.trim(), ignoreCase = true) ||
                    it.displayName.equals(raw.trim(), ignoreCase = true)
            } ?: MEDIUM
        }
    }
}

data class AiAnalysisResult(
    val suggestedCategory: String = "",
    val issueTitle: String = "",
    val summary: String = "",
    val detectedProblem: String = "",
    val suggestedPriority: String = "Medium",
    val priorityReason: String = "",
    val safetyImplications: String = "",
    val suggestedDepartment: String = "",
    val keywords: List<String> = emptyList(),
    val possibleSafetyConcern: Boolean = false,
    val missingInformation: List<String> = emptyList(),
    val recommendedHumanReviewAction: String = "Human review required before dispatch",
    val imageUnclear: Boolean = false,
    val uncertaintyNote: String = "",
    val confidence: Float = 0.88f,
    val isAiGenerated: Boolean = true,
    val disclaimer: String = "AI-generated suggestion — requires human review"
)

data class TimelineEvent(
    val id: String = "",
    val timestamp: Long = 0L,
    val status: ComplaintStatus = ComplaintStatus.SUBMITTED,
    val actor: String = "",
    val note: String = ""
)

data class OfficerNote(
    val id: String = "",
    val timestamp: Long = 0L,
    val author: String = "",
    val authorUid: String = "",
    val note: String = ""
)

data class CitizenFeedback(
    val id: String = "",
    val reporterUid: String = "",
    val rating: Int = 5,
    val resolvedConfirmed: Boolean = true,
    val comment: String = "",
    val createdAt: Long = 0L
)

data class AuditLogEntry(
    val id: String = "",
    val actorUid: String = "",
    val actorName: String = "",
    val action: String = "",
    val details: String = "",
    val timestamp: Long = 0L
)

enum class ClusterStatus(val displayName: String) {
    OPEN("Open Cluster"),
    CONFIRMED_DUPLICATE("Confirmed Duplicate"),
    IN_PROGRESS("Resolution In Progress"),
    RESOLVED("Cluster Resolved"),
    DISMISSED("Rejected / Separate Issues");

    companion object {
        fun fromRaw(raw: String?): ClusterStatus {
            if (raw.isNullOrBlank()) return OPEN
            return entries.firstOrNull { it.name.equals(raw.trim(), ignoreCase = true) } ?: OPEN
        }
    }
}

data class IssueCluster(
    val docId: String = "",
    val clusterCode: String = "",
    val title: String = "",
    val category: ComplaintCategory = ComplaintCategory.OTHER,
    val areaLabel: String = "",
    val ward: String = "",
    val centroidLat: Double? = null,
    val centroidLng: Double? = null,
    val complaintIds: List<String> = emptyList(),
    val reportCount: Int = 1,
    val severity: PriorityLevel = PriorityLevel.MEDIUM,
    val status: ClusterStatus = ClusterStatus.OPEN,
    val createdAt: Long = 0L,
    val updatedAt: Long = 0L
)

data class DuplicateSuggestion(
    val existingComplaintId: String,
    val existingTitle: String,
    val locality: String,
    val status: ComplaintStatus,
    val similarityReason: String,
    val similarityScore: Float,
    val clusterId: String? = null
)

data class CivicAnnouncement(
    val id: String = "",
    val title: String = "",
    val message: String = "",
    val createdAt: Long = 0L
)

data class CivicAnalyticsSnapshot(
    val totalComplaints: Int = 0,
    val submittedCount: Int = 0,
    val underReviewCount: Int = 0,
    val verifiedCount: Int = 0,
    val assignedCount: Int = 0,
    val inProgressCount: Int = 0,
    val resolvedCount: Int = 0,
    val rejectedCount: Int = 0,
    val resolutionRatePct: Int = 0,
    val highCriticalCount: Int = 0,
    val highCriticalPct: Int = 0,
    val clusterCount: Int = 0,
    val duplicateLinkedCount: Int = 0,
    val avgResolutionHours: Double? = null
)

data class Complaint(
    val id: String = "",
    val docId: String = "",
    val reporterUid: String = "",
    val title: String = "",
    val description: String = "",
    val category: ComplaintCategory = ComplaintCategory.OTHER,
    val subcategory: String = "",
    val locality: String = "",
    val ward: String = "",
    val latitude: Double? = null,
    val longitude: Double? = null,
    val photoUri: String? = null,
    val photoUris: List<String> = emptyList(),
    val resolutionPhotoUri: String? = null,
    val status: ComplaintStatus = ComplaintStatus.SUBMITTED,
    val rejectionReason: String? = null,
    val suggestedPriority: PriorityLevel = PriorityLevel.MEDIUM,
    val officerPriorityOverride: PriorityLevel? = null,
    val assignedDepartment: String = "",
    val clusterId: String? = null,
    val duplicateOfId: String? = null,
    val aiAnalysis: AiAnalysisResult? = null,
    val timeline: List<TimelineEvent> = emptyList(),
    val citizenContact: String? = null,
    val internalNotes: List<OfficerNote> = emptyList(),
    val resolutionNote: String? = null,
    val feedback: CitizenFeedback? = null,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis(),
    val isDemoSeed: Boolean = false
) {
    val effectivePriority: PriorityLevel
        get() = officerPriorityOverride ?: suggestedPriority

    val allPhotoUris: List<String>
        get() = photoUris.ifEmpty { listOfNotNull(photoUri) }
}

enum class UserRole {
    CITIZEN,
    OFFICER
}

sealed interface UiState<out T> {
    data object Idle : UiState<Nothing>
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}
