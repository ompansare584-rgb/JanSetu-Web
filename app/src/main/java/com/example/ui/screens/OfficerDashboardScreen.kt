package com.example.ui.screens

import android.Manifest
import android.graphics.Bitmap
import android.net.Uri
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.automirrored.filled.CompareArrows
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.AssignmentTurnedIn
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Domain
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.NearMe
import androidx.compose.material.icons.filled.NotificationsNone
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.auth.JanSetuAuthManager
import com.example.data.JanSetuRepository
import com.example.data.UploadProgress
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.CivicDepartment
import com.example.model.ClusterStatus
import com.example.model.Complaint
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.example.model.IssueCluster
import com.example.model.PriorityLevel
import com.example.ui.components.CivicIssueMapView
import com.example.ui.components.PriorityBadge
import com.example.ui.components.StatusBadge
import com.example.ui.components.categoryIcon
import com.example.ui.theme.AmberTint
import com.example.ui.theme.BlueTint
import com.example.ui.theme.BorderLight
import com.example.ui.theme.CardBg
import com.example.ui.theme.DangerRed
import com.example.ui.theme.DeepBlue
import com.example.ui.theme.GreenTint
import com.example.ui.theme.MainBg
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.RedTint
import com.example.ui.theme.SlateTint
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TealAccent
import com.example.ui.theme.TealTint
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.ui.theme.WarningAmber
import com.example.ui.theme.janSetuTextFieldColors
import kotlinx.coroutines.launch
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class OfficerSection(val label: String, val icon: ImageVector) {
    OVERVIEW("Overview", Icons.Default.Dashboard),
    ALL_COMPLAINTS("All Complaints", Icons.AutoMirrored.Filled.List),
    PRIORITY_QUEUE("Priority Queue", Icons.Default.LocalFireDepartment),
    DUPLICATE_REVIEW("Duplicate Review", Icons.Default.ContentCopy),
    DEPARTMENT_ASSIGNMENT("Departments", Icons.Default.Domain),
    RESOLUTION_MANAGEMENT("Resolution", Icons.Default.AssignmentTurnedIn),
    ANALYTICS("Analytics", Icons.Default.BarChart),
    SETTINGS("Settings", Icons.Default.Settings)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OfficerDashboardScreen(
    language: AppLanguage,
    onLanguageChange: (AppLanguage) -> Unit = {},
    onNavigateDetail: (String) -> Unit,
    onSwitchToCitizen: () -> Unit = {},
    onSignOut: () -> Unit = {}
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val allComplaints by JanSetuRepository.complaints.collectAsState()
    val clusters by JanSetuRepository.clusters.collectAsState()
    val authUser by JanSetuAuthManager.currentUserState.collectAsState()

    val actorName = authUser?.displayName?.ifBlank { "Municipal Officer" } ?: "Municipal Officer"

    var activeSection by remember { mutableStateOf(OfficerSection.OVERVIEW) }
    var searchQuery by remember { mutableStateOf("") }
    var categoryFilter by remember { mutableStateOf<ComplaintCategory?>(null) }
    var statusFilter by remember { mutableStateOf<ComplaintStatus?>(null) }
    var priorityFilter by remember { mutableStateOf<PriorityLevel?>(null) }
    var selectedDeptFilter by remember { mutableStateOf<CivicDepartment?>(null) }
    var showMapView by remember { mutableStateOf(false) }

    var actionFeedback by remember { mutableStateOf<Pair<String, Boolean>?>(null) }

    // Dialog States
    var statusDialogComplaint by remember { mutableStateOf<Complaint?>(null) }
    var selectedNewStatus by remember { mutableStateOf(ComplaintStatus.IN_PROGRESS) }
    var statusUpdateNote by remember { mutableStateOf("") }
    var statusUpdatePhoto by remember { mutableStateOf<String?>(null) }
    var rejectionReasonInput by remember { mutableStateOf("") }
    var isUpdatingStatus by remember { mutableStateOf(false) }
    var statusUploadProgress by remember { mutableStateOf<UploadProgress?>(null) }
    var statusDialogError by remember { mutableStateOf<String?>(null) }

    var priorityDialogComplaint by remember { mutableStateOf<Complaint?>(null) }
    var selectedNewPriority by remember { mutableStateOf(PriorityLevel.HIGH) }
    var priorityOverrideReason by remember { mutableStateOf("") }

    var noteDialogComplaint by remember { mutableStateOf<Complaint?>(null) }
    var internalNoteText by remember { mutableStateOf("") }

    var deptDialogComplaint by remember { mutableStateOf<Complaint?>(null) }
    var selectedNewDept by remember { mutableStateOf(CivicDepartment.GENERAL_ADMIN) }
    var deptAssignNote by remember { mutableStateOf("") }

    var showAlertsDialog by remember { mutableStateOf(false) }
    var showSignOutDialog by remember { mutableStateOf(false) }

    val resolutionCameraLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicturePreview()
    ) { bitmap: Bitmap? ->
        if (bitmap != null) {
            try {
                val file = File(context.cacheDir, "jansetu_officer_res_${System.currentTimeMillis()}.jpg")
                FileOutputStream(file).use { out ->
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 92, out)
                }
                statusUpdatePhoto = Uri.fromFile(file).toString()
            } catch (e: Exception) {
                Log.e("OfficerCamera", "Failed saving officer resolution photo", e)
            }
        }
    }

    val resolutionCameraPermission = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            resolutionCameraLauncher.launch(null)
        } else {
            actionFeedback = Pair("Camera permission denied. You can choose a photo from gallery.", true)
        }
    }

    val resolutionPhotoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        uri?.let { statusUpdatePhoto = it.toString() }
    }

    val dateFormat = remember { SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()) }

    // Real metrics derived strictly from synced Firestore state
    val totalCount = allComplaints.size
    val newSubmittedCount = allComplaints.count {
        it.status == ComplaintStatus.SUBMITTED || it.status == ComplaintStatus.UNDER_REVIEW
    }
    val highPriorityCount = allComplaints.count {
        it.effectivePriority == PriorityLevel.HIGH || it.effectivePriority == PriorityLevel.CRITICAL
    }
    val inProgressCount = allComplaints.count {
        it.status == ComplaintStatus.IN_PROGRESS || it.status == ComplaintStatus.ASSIGNED || it.status == ComplaintStatus.VERIFIED
    }
    val urgentQueue = remember(allComplaints) {
        allComplaints
            .filter { it.status != ComplaintStatus.RESOLVED && it.status != ComplaintStatus.REJECTED }
            .sortedWith(
                compareByDescending<Complaint> { it.effectivePriority.ordinal }
                    .thenByDescending { it.createdAt }
            )
    }

    val categorySlices = remember(allComplaints) {
        listOf(
            Triple(ComplaintCategory.ROADS, PrimaryBlue, "Roads"),
            Triple(ComplaintCategory.SANITATION, WarningAmber, "Sanitation"),
            Triple(ComplaintCategory.WATER_DRAINAGE, Color(0xFF0284C7), "Water & Drain"),
            Triple(ComplaintCategory.ELECTRICITY, TealAccent, "Electricity"),
            Triple(ComplaintCategory.PUBLIC_SPACES, Color(0xFF6366F1), "Public Spaces"),
            Triple(ComplaintCategory.OTHER, TextSecondary, "Other")
        ).map { (cat, color, shortLabel) ->
            CategoryChartSlice(cat, shortLabel, allComplaints.count { it.category == cat }, color)
        }
    }

    val priorityCounts = remember(allComplaints) {
        listOf(
            Triple("Critical", allComplaints.count { it.effectivePriority == PriorityLevel.CRITICAL }, DangerRed),
            Triple("High", allComplaints.count { it.effectivePriority == PriorityLevel.HIGH }, WarningAmber),
            Triple("Medium", allComplaints.count { it.effectivePriority == PriorityLevel.MEDIUM }, SuccessGreen),
            Triple("Low", allComplaints.count { it.effectivePriority == PriorityLevel.LOW }, PrimaryBlue)
        )
    }

    val recentActivityEvents = remember(allComplaints) {
        allComplaints.flatMap { comp ->
            comp.timeline.map { ev -> comp.id to ev }
        }.sortedByDescending { it.second.timestamp }.take(5)
    }

    val filteredComplaints = remember(
        allComplaints, searchQuery, categoryFilter, statusFilter, priorityFilter, selectedDeptFilter, activeSection
    ) {
        allComplaints.filter { comp ->
            val matchQuery = searchQuery.isBlank() ||
                comp.id.contains(searchQuery, ignoreCase = true) ||
                comp.title.contains(searchQuery, ignoreCase = true) ||
                comp.locality.contains(searchQuery, ignoreCase = true) ||
                comp.assignedDepartment.contains(searchQuery, ignoreCase = true)
            val matchCat = categoryFilter == null || comp.category == categoryFilter
            val matchStatus = statusFilter == null || comp.status == statusFilter
            val matchPriority = priorityFilter == null || comp.effectivePriority == priorityFilter
            val matchDept = selectedDeptFilter == null ||
                comp.assignedDepartment.equals(selectedDeptFilter?.displayName, ignoreCase = true)

            val sectionMatch = when (activeSection) {
                OfficerSection.PRIORITY_QUEUE ->
                    comp.effectivePriority == PriorityLevel.HIGH || comp.effectivePriority == PriorityLevel.CRITICAL
                OfficerSection.RESOLUTION_MANAGEMENT ->
                    comp.status == ComplaintStatus.ASSIGNED ||
                        comp.status == ComplaintStatus.IN_PROGRESS ||
                        comp.status == ComplaintStatus.RESOLVED ||
                        comp.status == ComplaintStatus.REJECTED
                OfficerSection.DEPARTMENT_ASSIGNMENT -> matchDept
                else -> true
            }
            matchQuery && matchCat && matchStatus && matchPriority && sectionMatch
        }.let { list ->
            if (activeSection == OfficerSection.PRIORITY_QUEUE) {
                list.sortedWith(
                    compareByDescending<Complaint> { it.effectivePriority.ordinal }
                        .thenByDescending { it.createdAt }
                )
            } else {
                list
            }
        }
    }

    // Dialog 1: Status Update Dialog
    statusDialogComplaint?.let { comp ->
        val isRejectionInvalid = selectedNewStatus == ComplaintStatus.REJECTED && rejectionReasonInput.trim().length < 5
        AlertDialog(
            onDismissRequest = {
                if (!isUpdatingStatus) {
                    statusDialogComplaint = null
                    statusDialogError = null
                    statusUploadProgress = null
                }
            },
            title = {
                Text(
                    text = Localization.t("dialog_update_status_title", language),
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            },
            text = {
                Column {
                    Text(
                        text = "${comp.id} — ${comp.title}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = Localization.t("dialog_new_status", language),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 6.dp)
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ComplaintStatus.entries.forEach { status ->
                            FilterChip(
                                selected = selectedNewStatus == status,
                                onClick = { if (!isUpdatingStatus) selectedNewStatus = status },
                                label = { Text(status.getLocalizedName(language.code), fontSize = 11.sp) },
                                shape = RoundedCornerShape(8.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    OutlinedTextField(
                        value = statusUpdateNote,
                        onValueChange = { statusUpdateNote = it },
                        enabled = !isUpdatingStatus,
                        label = { Text(Localization.t("dialog_status_note", language)) },
                        placeholder = { Text("Field verification or progress details...", color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 3,
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )

                    if (selectedNewStatus == ComplaintStatus.REJECTED) {
                        Spacer(modifier = Modifier.height(8.dp))
                        OutlinedTextField(
                            value = rejectionReasonInput,
                            onValueChange = { rejectionReasonInput = it },
                            enabled = !isUpdatingStatus,
                            label = { Text("Mandatory Rejection Reason (min 5 chars) *") },
                            placeholder = { Text("Explain clearly why report cannot be actioned...", color = TextSecondary) },
                            textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                            modifier = Modifier.fillMaxWidth(),
                            maxLines = 3,
                            shape = RoundedCornerShape(10.dp),
                            colors = janSetuTextFieldColors()
                        )
                    }

                    if (selectedNewStatus == ComplaintStatus.RESOLVED) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { resolutionCameraPermission.launch(Manifest.permission.CAMERA) },
                                enabled = !isUpdatingStatus,
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Camera", fontSize = 11.sp)
                            }
                            OutlinedButton(
                                onClick = {
                                    resolutionPhotoPicker.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                },
                                enabled = !isUpdatingStatus,
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Icon(Icons.Default.PhotoLibrary, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Gallery", fontSize = 11.sp)
                            }
                        }
                        if (statusUpdatePhoto != null) {
                            Text(
                                text = "✓ Resolution evidence photo attached (will upload to cloud storage)",
                                style = MaterialTheme.typography.labelSmall,
                                color = SuccessGreen,
                                modifier = Modifier.padding(top = 4.dp)
                            )
                        }
                    }

                    if (isUpdatingStatus) {
                        Spacer(modifier = Modifier.height(10.dp))
                        val progress = statusUploadProgress
                        Text(
                            text = progress?.label?.ifBlank { "Saving status update..." } ?: "Saving status update...",
                            style = MaterialTheme.typography.labelSmall,
                            color = PrimaryBlue,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        if (progress != null && progress.totalFiles > 0) {
                            LinearProgressIndicator(
                                progress = { progress.overallFraction },
                                modifier = Modifier.fillMaxWidth()
                            )
                        } else {
                            LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                        }
                    }

                    statusDialogError?.let { errMsg ->
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = errMsg,
                            style = MaterialTheme.typography.bodySmall,
                            color = DangerRed
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = !isRejectionInvalid && !isUpdatingStatus,
                    onClick = {
                        val target = comp
                        val targetStatus = selectedNewStatus
                        val noteText = statusUpdateNote
                        val photo = statusUpdatePhoto
                        val rejectText = rejectionReasonInput
                        isUpdatingStatus = true
                        statusDialogError = null
                        statusUploadProgress = null

                        coroutineScope.launch {
                            val res = JanSetuRepository.updateStatus(
                                idOrDocId = target.docId.ifBlank { target.id },
                                newStatus = targetStatus,
                                actor = actorName,
                                note = noteText.ifBlank { "Status updated to ${targetStatus.displayName}" },
                                resolutionPhotoUri = photo,
                                rejectionReason = if (targetStatus == ComplaintStatus.REJECTED) rejectText else null,
                                context = context,
                                onUploadProgress = { statusUploadProgress = it }
                            )
                            isUpdatingStatus = false
                            statusUploadProgress = null
                            res.onSuccess {
                                statusDialogComplaint = null
                                statusUpdateNote = ""
                                statusUpdatePhoto = null
                                rejectionReasonInput = ""
                                statusDialogError = null
                                actionFeedback = Pair("${target.id} updated to ${targetStatus.displayName}.", false)
                            }.onFailure { err ->
                                statusDialogError = err.localizedMessage ?: "Failed to update status."
                                actionFeedback = Pair(statusDialogError!!, true)
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(if (isUpdatingStatus) "Uploading..." else Localization.t("btn_save_update", language))
                }
            },
            dismissButton = {
                TextButton(
                    enabled = !isUpdatingStatus,
                    onClick = {
                        statusDialogComplaint = null
                        statusDialogError = null
                        statusUploadProgress = null
                    }
                ) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    // Dialog 2: Priority Override Dialog
    priorityDialogComplaint?.let { comp ->
        AlertDialog(
            onDismissRequest = { priorityDialogComplaint = null },
            title = {
                Text(
                    text = Localization.t("dialog_override_priority_title", language),
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            },
            text = {
                Column {
                    Text(
                        text = "Current Priority: ${comp.effectivePriority.displayName} (AI: ${comp.suggestedPriority.displayName})",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "Select Officer Override Priority",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 6.dp)
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PriorityLevel.entries.forEach { p ->
                            FilterChip(
                                selected = selectedNewPriority == p,
                                onClick = { selectedNewPriority = p },
                                label = { Text(p.getLocalizedName(language.code), fontSize = 11.sp) },
                                shape = RoundedCornerShape(8.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    OutlinedTextField(
                        value = priorityOverrideReason,
                        onValueChange = { priorityOverrideReason = it },
                        label = { Text(Localization.t("dialog_override_reason", language)) },
                        placeholder = { Text("Ground inspection assessment...", color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 3,
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val target = comp
                        val newPrio = selectedNewPriority
                        val reasonText = priorityOverrideReason
                        priorityDialogComplaint = null
                        priorityOverrideReason = ""

                        coroutineScope.launch {
                            val res = JanSetuRepository.overridePriority(
                                idOrDocId = target.docId.ifBlank { target.id },
                                newPriority = newPrio,
                                actor = actorName,
                                reason = reasonText.ifBlank { "Officer assessment" }
                            )
                            actionFeedback = res.fold(
                                onSuccess = { Pair("Priority for ${target.id} updated to ${newPrio.displayName}.", false) },
                                onFailure = { Pair(it.localizedMessage ?: "Failed to override priority.", true) }
                            )
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("confirm", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { priorityDialogComplaint = null }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    // Dialog 3: Internal Officer Note Dialog
    noteDialogComplaint?.let { comp ->
        AlertDialog(
            onDismissRequest = { noteDialogComplaint = null },
            title = {
                Text(
                    text = Localization.t("dialog_internal_note_title", language),
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            },
            text = {
                Column {
                    Text(
                        text = "${comp.id} — ${comp.title}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = internalNoteText,
                        onValueChange = { internalNoteText = it },
                        label = { Text(Localization.t("dialog_internal_note_label", language)) },
                        placeholder = { Text("Inspection team notes (hidden from public tracking)...", color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = internalNoteText.trim().length >= 2,
                    onClick = {
                        val target = comp
                        val text = internalNoteText
                        noteDialogComplaint = null
                        internalNoteText = ""

                        coroutineScope.launch {
                            val res = JanSetuRepository.addOfficerNote(
                                idOrDocId = target.docId.ifBlank { target.id },
                                author = actorName,
                                note = text
                            )
                            actionFeedback = res.fold(
                                onSuccess = { Pair("Internal note recorded on ${target.id}.", false) },
                                onFailure = { Pair(it.localizedMessage ?: "Failed to save note.", true) }
                            )
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("confirm", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { noteDialogComplaint = null }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    // Dialog 4: Department Assignment Dialog
    deptDialogComplaint?.let { comp ->
        AlertDialog(
            onDismissRequest = { deptDialogComplaint = null },
            title = { Text("Assign Municipal Department", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                Column {
                    Text(
                        text = "${comp.id} — Current: ${comp.assignedDepartment}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        CivicDepartment.entries.forEach { dept ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (selectedNewDept == dept) BlueTint else SlateTint)
                                    .clickable { selectedNewDept = dept }
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = dept.displayName,
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = if (selectedNewDept == dept) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selectedNewDept == dept) PrimaryBlue else TextPrimary
                                )
                                if (selectedNewDept == dept) {
                                    Icon(Icons.Default.Check, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = deptAssignNote,
                        onValueChange = { deptAssignNote = it },
                        label = { Text("Assignment Note (Optional)") },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        colors = janSetuTextFieldColors()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val target = comp
                        val dept = selectedNewDept
                        val note = deptAssignNote
                        deptDialogComplaint = null
                        deptAssignNote = ""

                        coroutineScope.launch {
                            val res = JanSetuRepository.reassignDepartment(
                                idOrDocId = target.docId.ifBlank { target.id },
                                newDepartment = dept,
                                actor = actorName,
                                note = note
                            )
                            actionFeedback = res.fold(
                                onSuccess = { Pair("${target.id} assigned to ${dept.displayName}.", false) },
                                onFailure = { Pair(it.localizedMessage ?: "Failed to assign department.", true) }
                            )
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("confirm", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { deptDialogComplaint = null }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    // Dialog 5: Priority Alerts Quick Popover
    if (showAlertsDialog) {
        AlertDialog(
            onDismissRequest = { showAlertsDialog = false },
            title = { Text("Urgent Operational Queue", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                if (urgentQueue.isEmpty()) {
                    Text("No active urgent reports pending review.", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        urgentQueue.take(4).forEach { comp ->
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = SlateTint,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        showAlertsDialog = false
                                        onNavigateDetail(comp.id)
                                    }
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(comp.id, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                        PriorityBadge(comp.effectivePriority, language.code)
                                    }
                                    Text(comp.title, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(comp.locality, style = MaterialTheme.typography.labelSmall, color = TextSecondary, maxLines = 1)
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        showAlertsDialog = false
                        activeSection = OfficerSection.PRIORITY_QUEUE
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text("Open Priority Queue")
                }
            },
            dismissButton = {
                TextButton(onClick = { showAlertsDialog = false }) { Text("Close") }
            }
        )
    }

    if (showSignOutDialog) {
        AlertDialog(
            onDismissRequest = { showSignOutDialog = false },
            title = { Text("Sign Out", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = { Text("Sign out of your administrator account on JanSetu?", style = MaterialTheme.typography.bodyMedium, color = TextSecondary) },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutDialog = false
                        onSignOut()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = DangerRed)
                ) {
                    Text("Sign Out")
                }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutDialog = false }) { Text(Localization.t("cancel", language)) }
            }
        )
    }

    // Main Officer Layout (Responsive: Sidebar + Content on wide screen, Horizontal Tabs on mobile)
    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(MainBg)
            .testTag("officer_dashboard_screen")
    ) {
        val isWideScreen = maxWidth > 720.dp

        Row(modifier = Modifier.fillMaxSize()) {
            if (isWideScreen) {
                OfficerDesktopSidebar(
                    activeSection = activeSection,
                    onSectionChange = { activeSection = it },
                    onSwitchToCitizen = onSwitchToCitizen
                )
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
            ) {
                OfficerTopHeader(
                    searchQuery = searchQuery,
                    onSearchChange = { searchQuery = it },
                    officerName = actorName,
                    department = authUser?.department ?: "Municipal Control",
                    urgentCount = urgentQueue.count {
                        it.effectivePriority == PriorityLevel.CRITICAL || it.effectivePriority == PriorityLevel.HIGH
                    },
                    onOpenAlerts = { showAlertsDialog = true },
                    onSwitchToCitizen = onSwitchToCitizen,
                    isWideScreen = isWideScreen
                )

                if (!isWideScreen) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color.White)
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        OfficerSection.entries.forEach { section ->
                            FilterChip(
                                selected = activeSection == section,
                                onClick = { activeSection = section },
                                label = { Text(section.label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) },
                                leadingIcon = {
                                    Icon(section.icon, contentDescription = null, modifier = Modifier.size(14.dp))
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = DeepBlue,
                                    selectedLabelColor = Color.White,
                                    selectedLeadingIconColor = Color.White,
                                    containerColor = SlateTint,
                                    labelColor = TextPrimary
                                ),
                                shape = RoundedCornerShape(10.dp)
                            )
                        }
                    }
                }

                // Inline feedback banner
                actionFeedback?.let { (msg, isError) ->
                    Surface(
                        color = if (isError) RedTint else GreenTint,
                        border = BorderStroke(1.dp, if (isError) Color(0xFFFECACA) else Color(0xFFBBF7D0)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = msg,
                                style = MaterialTheme.typography.bodySmall,
                                color = if (isError) DangerRed else SuccessGreen,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.weight(1f)
                            )
                            TextButton(onClick = { actionFeedback = null }, contentPadding = PaddingValues(horizontal = 6.dp)) {
                                Text("Dismiss", fontSize = 11.sp)
                            }
                        }
                    }
                }

                if (activeSection == OfficerSection.ANALYTICS) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        AnalyticsScreen(language = language)
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp, 12.dp, 16.dp, 88.dp)
                    ) {
                        when (activeSection) {
                            OfficerSection.OVERVIEW -> {
                                item {
                                    Column(modifier = Modifier.padding(bottom = 14.dp)) {
                                        Text(
                                            text = "Operations Overview",
                                            style = MaterialTheme.typography.titleLarge,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = Localization.t("officer_badge", language),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TextSecondary,
                                            modifier = Modifier.padding(top = 2.dp)
                                        )
                                    }
                                }

                                // 4 Operational Summary Cards
                                item {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        OfficerSummaryCard("Total Complaints", totalCount, Icons.AutoMirrored.Filled.Assignment, PrimaryBlue, BlueTint)
                                        OfficerSummaryCard("New / Review", newSubmittedCount, Icons.Default.NearMe, WarningAmber, AmberTint)
                                        OfficerSummaryCard("High / Critical", highPriorityCount, Icons.Default.LocalFireDepartment, DangerRed, RedTint)
                                        OfficerSummaryCard("Active / Dispatch", inProgressCount, Icons.Default.AssignmentTurnedIn, Color(0xFF0284C7), Color(0xFFE0F2FE))
                                    }
                                    Spacer(modifier = Modifier.height(16.dp))
                                }

                                // Priority Queue Preview Table
                                item {
                                    Card(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = CardBg),
                                        border = BorderStroke(1.dp, BorderLight),
                                        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                                    ) {
                                        Column(modifier = Modifier.padding(16.dp)) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "Priority Queue",
                                                    style = MaterialTheme.typography.titleMedium,
                                                    fontWeight = FontWeight.Bold,
                                                    color = TextPrimary
                                                )
                                                TextButton(onClick = { activeSection = OfficerSection.ALL_COMPLAINTS }) {
                                                    Text("View All", color = PrimaryBlue, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                                }
                                            }

                                            Spacer(modifier = Modifier.height(8.dp))

                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .background(SlateTint, RoundedCornerShape(8.dp))
                                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text("ID", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextSecondary, modifier = Modifier.width(92.dp))
                                                Text("Issue", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextSecondary, modifier = Modifier.weight(1.5f))
                                                Text("Priority", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextSecondary, modifier = Modifier.width(80.dp))
                                                Text("Status", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextSecondary, modifier = Modifier.width(85.dp))
                                                Text("Action", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextSecondary, modifier = Modifier.width(50.dp))
                                            }

                                            if (filteredComplaints.isEmpty()) {
                                                Text(
                                                    text = Localization.t("empty_complaints", language),
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = TextSecondary,
                                                    modifier = Modifier.padding(14.dp)
                                                )
                                            } else {
                                                filteredComplaints.take(6).forEach { comp ->
                                                    Row(
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .clickable { onNavigateDetail(comp.id) }
                                                            .padding(horizontal = 10.dp, vertical = 10.dp),
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Text(comp.id, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = PrimaryBlue, modifier = Modifier.width(92.dp), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                        Column(modifier = Modifier.weight(1.5f).padding(end = 6.dp)) {
                                                            Text(comp.title, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                            Text(comp.locality, style = MaterialTheme.typography.labelSmall, color = TextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                        }
                                                        Box(modifier = Modifier.width(80.dp)) {
                                                            PriorityBadge(comp.effectivePriority, language.code)
                                                        }
                                                        Box(modifier = Modifier.width(85.dp)) {
                                                            StatusBadge(comp.status, language.code)
                                                        }
                                                        TextButton(
                                                            onClick = { onNavigateDetail(comp.id) },
                                                            modifier = Modifier.width(50.dp),
                                                            contentPadding = PaddingValues(0.dp)
                                                        ) {
                                                            Text("View", fontSize = 12.sp, color = PrimaryBlue, fontWeight = FontWeight.Bold)
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(16.dp))
                                }

                                // Data-Driven Donut & Priority Distribution Charts
                                item {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                                    ) {
                                        Card(
                                            modifier = Modifier.weight(1.25f),
                                            shape = RoundedCornerShape(16.dp),
                                            colors = CardDefaults.cardColors(containerColor = CardBg),
                                            border = BorderStroke(1.dp, BorderLight),
                                            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                                        ) {
                                            Column(modifier = Modifier.padding(14.dp)) {
                                                Text("Complaint Distribution", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = TextPrimary)
                                                Spacer(modifier = Modifier.height(10.dp))
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                                ) {
                                                    Box(
                                                        modifier = Modifier.size(90.dp),
                                                        contentAlignment = Alignment.Center
                                                    ) {
                                                        Canvas(modifier = Modifier.fillMaxSize()) {
                                                            val strokeWidth = 14.dp.toPx()
                                                            val radius = (size.minDimension - strokeWidth) / 2
                                                            val center = Offset(size.width / 2, size.height / 2)

                                                            drawCircle(
                                                                color = SlateTint,
                                                                radius = radius,
                                                                center = center,
                                                                style = Stroke(strokeWidth)
                                                            )

                                                            if (totalCount > 0) {
                                                                var startAngle = -90f
                                                                categorySlices.forEach { slice ->
                                                                    if (slice.count > 0) {
                                                                        val sweep = (slice.count.toFloat() / totalCount.toFloat()) * 360f
                                                                        val gap = if (categorySlices.count { it.count > 0 } > 1) 4f else 0f
                                                                        drawArc(
                                                                            color = slice.color,
                                                                            startAngle = startAngle,
                                                                            sweepAngle = (sweep - gap).coerceAtLeast(2f),
                                                                            useCenter = false,
                                                                            style = Stroke(strokeWidth, cap = StrokeCap.Round)
                                                                        )
                                                                        startAngle += sweep
                                                                    }
                                                                }
                                                            }
                                                        }
                                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                                            Text(text = totalCount.toString(), fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = TextPrimary)
                                                            Text(text = "Total", fontSize = 9.sp, color = TextSecondary)
                                                        }
                                                    }

                                                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                                        categorySlices.forEach { slice ->
                                                            LegendItem(slice.shortLabel, slice.count, slice.color)
                                                        }
                                                    }
                                                }
                                            }
                                        }

                                        Card(
                                            modifier = Modifier.weight(1f),
                                            shape = RoundedCornerShape(16.dp),
                                            colors = CardDefaults.cardColors(containerColor = CardBg),
                                            border = BorderStroke(1.dp, BorderLight),
                                            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                                        ) {
                                            Column(modifier = Modifier.padding(14.dp)) {
                                                Text("Priority Distribution", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = TextPrimary)
                                                Spacer(modifier = Modifier.height(14.dp))

                                                val maxPrioCount = priorityCounts.maxOfOrNull { it.second }?.coerceAtLeast(1) ?: 1
                                                Row(
                                                    modifier = Modifier.fillMaxWidth().height(104.dp),
                                                    horizontalArrangement = Arrangement.SpaceEvenly,
                                                    verticalAlignment = Alignment.Bottom
                                                ) {
                                                    priorityCounts.forEach { (label, count, color) ->
                                                        val barHeight = if (count == 0) 4.dp else ((count.toFloat() / maxPrioCount) * 72f).dp.coerceAtLeast(10.dp)
                                                        PriorityBar(label, count, color, barHeight)
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(16.dp))
                                }

                                // Live Recent Activity Log
                                item {
                                    Card(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = CardBg),
                                        border = BorderStroke(1.dp, BorderLight),
                                        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                                    ) {
                                        Column(modifier = Modifier.padding(16.dp)) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text("Recent Activity", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = TextPrimary)
                                                TextButton(onClick = { activeSection = OfficerSection.ALL_COMPLAINTS }) {
                                                    Text("View All", color = PrimaryBlue, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                                }
                                            }
                                            Spacer(modifier = Modifier.height(6.dp))
                                            if (recentActivityEvents.isEmpty()) {
                                                Text("No recent timeline activity recorded yet.", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                                            } else {
                                                recentActivityEvents.forEach { (compId, event) ->
                                                    val (iconTint, iconBg) = when (event.status) {
                                                        ComplaintStatus.RESOLVED -> Pair(SuccessGreen, GreenTint)
                                                        ComplaintStatus.REJECTED -> Pair(DangerRed, RedTint)
                                                        ComplaintStatus.ASSIGNED -> Pair(WarningAmber, AmberTint)
                                                        else -> Pair(PrimaryBlue, BlueTint)
                                                    }
                                                    ActivityRow(
                                                        id = compId,
                                                        action = event.note.ifBlank { "${event.status.displayName} by ${event.actor}" },
                                                        time = dateFormat.format(Date(event.timestamp)),
                                                        iconTint = iconTint,
                                                        iconBg = iconBg,
                                                        onClick = { onNavigateDetail(compId) }
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(16.dp))
                                }

                                // Quick Officer Action Controls
                                item {
                                    val targetComp = allComplaints.firstOrNull()
                                    Card(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = CardBg),
                                        border = BorderStroke(1.dp, BorderLight),
                                        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                                    ) {
                                        Column(modifier = Modifier.padding(16.dp)) {
                                            Text("Quick Officer Actions", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = TextPrimary)
                                            if (targetComp == null) {
                                                Text(
                                                    text = "Submit or sync a civic report to take operational actions.",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = TextSecondary,
                                                    modifier = Modifier.padding(top = 4.dp)
                                                )
                                            } else {
                                                Text(
                                                    text = "Latest report ${targetComp.id} — ${targetComp.title}",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = TextSecondary,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                    modifier = Modifier.padding(top = 2.dp, bottom = 12.dp)
                                                )

                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                                ) {
                                                    Button(
                                                        onClick = {
                                                            statusDialogComplaint = targetComp
                                                            selectedNewStatus = targetComp.status
                                                        },
                                                        modifier = Modifier.weight(1f),
                                                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                                        shape = RoundedCornerShape(10.dp)
                                                    ) {
                                                        Text("Update Status", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                                    }

                                                    OutlinedButton(
                                                        onClick = {
                                                            priorityDialogComplaint = targetComp
                                                            selectedNewPriority = targetComp.effectivePriority
                                                        },
                                                        modifier = Modifier.weight(1f),
                                                        shape = RoundedCornerShape(10.dp)
                                                    ) {
                                                        Text("Priority", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                                    }

                                                    OutlinedButton(
                                                        onClick = { noteDialogComplaint = targetComp },
                                                        modifier = Modifier.weight(0.9f),
                                                        shape = RoundedCornerShape(10.dp)
                                                    ) {
                                                        Text("Add Note", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            OfficerSection.ALL_COMPLAINTS -> {
                                item {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column {
                                            Text("All Civic Complaints", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
                                            Text("${filteredComplaints.size} matching reports", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                                        }
                                        OutlinedButton(
                                            onClick = { showMapView = !showMapView },
                                            shape = RoundedCornerShape(10.dp)
                                        ) {
                                            Icon(Icons.Default.Map, contentDescription = null, modifier = Modifier.size(16.dp), tint = PrimaryBlue)
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(if (showMapView) "Hide Map" else "Map View", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                        }
                                    }
                                    Spacer(modifier = Modifier.height(10.dp))

                                    if (showMapView) {
                                        CivicIssueMapView(
                                            complaints = filteredComplaints,
                                            clusters = clusters,
                                            selectedCategoryFilter = categoryFilter,
                                            onSelectComplaint = onNavigateDetail
                                        )
                                        Spacer(modifier = Modifier.height(12.dp))
                                    }

                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        FilterChip(
                                            selected = categoryFilter == null,
                                            onClick = { categoryFilter = null },
                                            label = { Text("All Categories", fontSize = 11.sp) }
                                        )
                                        ComplaintCategory.entries.forEach { cat ->
                                            FilterChip(
                                                selected = categoryFilter == cat,
                                                onClick = { categoryFilter = if (categoryFilter == cat) null else cat },
                                                label = { Text(cat.getLocalizedName(language.code), fontSize = 11.sp) }
                                            )
                                        }
                                    }

                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(top = 4.dp, bottom = 10.dp)
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        FilterChip(
                                            selected = statusFilter == null,
                                            onClick = { statusFilter = null },
                                            label = { Text("All Statuses", fontSize = 11.sp) }
                                        )
                                        ComplaintStatus.entries.forEach { st ->
                                            FilterChip(
                                                selected = statusFilter == st,
                                                onClick = { statusFilter = if (statusFilter == st) null else st },
                                                label = { Text(st.getLocalizedName(language.code), fontSize = 11.sp) }
                                            )
                                        }
                                    }
                                }

                                if (filteredComplaints.isEmpty()) {
                                    item {
                                        EmptySectionCard(Localization.t("empty_complaints", language))
                                    }
                                } else {
                                    items(filteredComplaints, key = { it.docId.ifBlank { it.id } }) { comp ->
                                        OfficerComplaintCard(
                                            complaint = comp,
                                            language = language,
                                            dateFormat = dateFormat,
                                            onOpenDetail = { onNavigateDetail(comp.id) },
                                            onUpdateStatus = {
                                                statusDialogComplaint = comp
                                                selectedNewStatus = comp.status
                                            },
                                            onOverridePriority = {
                                                priorityDialogComplaint = comp
                                                selectedNewPriority = comp.effectivePriority
                                            },
                                            onAddNote = { noteDialogComplaint = comp },
                                            onAssignDept = {
                                                deptDialogComplaint = comp
                                                selectedNewDept = CivicDepartment.fromRaw(comp.assignedDepartment)
                                            }
                                        )
                                    }
                                }
                            }

                            OfficerSection.PRIORITY_QUEUE -> {
                                item {
                                    Text("High & Critical Priority Queue", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
                                    Text("${filteredComplaints.size} escalated issues requiring rapid review", style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.padding(bottom = 12.dp))
                                }

                                if (filteredComplaints.isEmpty()) {
                                    item { EmptySectionCard("No High or Critical complaints matching search.") }
                                } else {
                                    items(filteredComplaints, key = { it.docId.ifBlank { it.id } }) { comp ->
                                        OfficerComplaintCard(
                                            complaint = comp,
                                            language = language,
                                            dateFormat = dateFormat,
                                            onOpenDetail = { onNavigateDetail(comp.id) },
                                            onUpdateStatus = {
                                                statusDialogComplaint = comp
                                                selectedNewStatus = comp.status
                                            },
                                            onOverridePriority = {
                                                priorityDialogComplaint = comp
                                                selectedNewPriority = comp.effectivePriority
                                            },
                                            onAddNote = { noteDialogComplaint = comp },
                                            onAssignDept = {
                                                deptDialogComplaint = comp
                                                selectedNewDept = CivicDepartment.fromRaw(comp.assignedDepartment)
                                            }
                                        )
                                    }
                                }
                            }

                            OfficerSection.DUPLICATE_REVIEW -> {
                                item {
                                    Text("Duplicate & Community Clusters", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
                                    Text("Coordinated clusters detected by location proximity, category, and report similarity.", style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.padding(bottom = 12.dp))
                                }

                                if (clusters.isEmpty()) {
                                    item {
                                        EmptySectionCard("No overlapping civic issue clusters detected yet.")
                                    }
                                } else {
                                    items(clusters, key = { it.docId.ifBlank { it.clusterCode } }) { cluster ->
                                        IssueClusterReviewCard(
                                            cluster = cluster,
                                            language = language,
                                            onConfirmDuplicate = {
                                                coroutineScope.launch {
                                                    val res = JanSetuRepository.updateClusterStatus(cluster.docId, ClusterStatus.CONFIRMED_DUPLICATE)
                                                    actionFeedback = res.fold(
                                                        onSuccess = { Pair("Cluster ${cluster.clusterCode} confirmed as grouped duplicate.", false) },
                                                        onFailure = { Pair(it.localizedMessage ?: "Failed to update cluster.", true) }
                                                    )
                                                }
                                            },
                                            onMarkInProgress = {
                                                coroutineScope.launch {
                                                    val res = JanSetuRepository.updateClusterStatus(cluster.docId, ClusterStatus.IN_PROGRESS)
                                                    actionFeedback = res.fold(
                                                        onSuccess = { Pair("Cluster ${cluster.clusterCode} marked In Progress.", false) },
                                                        onFailure = { Pair(it.localizedMessage ?: "Failed to update cluster.", true) }
                                                    )
                                                }
                                            },
                                            onResolveCluster = {
                                                coroutineScope.launch {
                                                    val res = JanSetuRepository.updateClusterStatus(cluster.docId, ClusterStatus.RESOLVED)
                                                    actionFeedback = res.fold(
                                                        onSuccess = { Pair("Cluster ${cluster.clusterCode} marked Resolved.", false) },
                                                        onFailure = { Pair(it.localizedMessage ?: "Failed to update cluster.", true) }
                                                    )
                                                }
                                            },
                                            onDismissCluster = {
                                                coroutineScope.launch {
                                                    val res = JanSetuRepository.updateClusterStatus(cluster.docId, ClusterStatus.DISMISSED)
                                                    actionFeedback = res.fold(
                                                        onSuccess = { Pair("Cluster ${cluster.clusterCode} dismissed as separate issues.", false) },
                                                        onFailure = { Pair(it.localizedMessage ?: "Failed to dismiss cluster.", true) }
                                                    )
                                                }
                                            },
                                            onOpenComplaint = { idOrDoc -> onNavigateDetail(idOrDoc) }
                                        )
                                    }
                                }
                            }

                            OfficerSection.DEPARTMENT_ASSIGNMENT -> {
                                item {
                                    Text("Department Routing & Assignment", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
                                    Text("Filter by department or reassign reports across municipal wings.", style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.padding(bottom = 8.dp))

                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(bottom = 12.dp)
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        FilterChip(
                                            selected = selectedDeptFilter == null,
                                            onClick = { selectedDeptFilter = null },
                                            label = { Text("All Departments", fontSize = 11.sp) }
                                        )
                                        CivicDepartment.entries.forEach { dept ->
                                            FilterChip(
                                                selected = selectedDeptFilter == dept,
                                                onClick = { selectedDeptFilter = if (selectedDeptFilter == dept) null else dept },
                                                label = { Text(dept.displayName, fontSize = 11.sp) }
                                            )
                                        }
                                    }
                                }

                                if (filteredComplaints.isEmpty()) {
                                    item { EmptySectionCard("No reports in selected department filter.") }
                                } else {
                                    items(filteredComplaints, key = { it.docId.ifBlank { it.id } }) { comp ->
                                        OfficerComplaintCard(
                                            complaint = comp,
                                            language = language,
                                            dateFormat = dateFormat,
                                            onOpenDetail = { onNavigateDetail(comp.id) },
                                            onUpdateStatus = {
                                                statusDialogComplaint = comp
                                                selectedNewStatus = comp.status
                                            },
                                            onOverridePriority = {
                                                priorityDialogComplaint = comp
                                                selectedNewPriority = comp.effectivePriority
                                            },
                                            onAddNote = { noteDialogComplaint = comp },
                                            onAssignDept = {
                                                deptDialogComplaint = comp
                                                selectedNewDept = CivicDepartment.fromRaw(comp.assignedDepartment)
                                            }
                                        )
                                    }
                                }
                            }

                            OfficerSection.RESOLUTION_MANAGEMENT -> {
                                item {
                                    Text("Resolution & Closure Workflow", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
                                    Text("Verify field completion, attach resolution evidence, or document rejection reasons.", style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.padding(bottom = 12.dp))
                                }

                                if (filteredComplaints.isEmpty()) {
                                    item { EmptySectionCard("No reports currently in dispatch or closure stages.") }
                                } else {
                                    items(filteredComplaints, key = { it.docId.ifBlank { it.id } }) { comp ->
                                        OfficerComplaintCard(
                                            complaint = comp,
                                            language = language,
                                            dateFormat = dateFormat,
                                            onOpenDetail = { onNavigateDetail(comp.id) },
                                            onUpdateStatus = {
                                                statusDialogComplaint = comp
                                                selectedNewStatus = ComplaintStatus.RESOLVED
                                            },
                                            onOverridePriority = {
                                                priorityDialogComplaint = comp
                                                selectedNewPriority = comp.effectivePriority
                                            },
                                            onAddNote = { noteDialogComplaint = comp },
                                            onAssignDept = {
                                                deptDialogComplaint = comp
                                                selectedNewDept = CivicDepartment.fromRaw(comp.assignedDepartment)
                                            }
                                        )
                                    }
                                }
                            }

                            OfficerSection.SETTINGS -> {
                                item {
                                    Text("Administrator Settings", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = TextPrimary, modifier = Modifier.padding(bottom = 12.dp))

                                    Card(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = CardBg),
                                        border = BorderStroke(1.dp, BorderLight)
                                    ) {
                                        Column(modifier = Modifier.padding(16.dp)) {
                                            Text("Verified Administrator Profile", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = TextPrimary)
                                            Spacer(modifier = Modifier.height(6.dp))
                                            Text(actorName, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold, color = DeepBlue)
                                            Text(authUser?.email ?: "Verified Google Account", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                                            authUser?.uid?.takeIf { it.isNotBlank() }?.let { uid ->
                                                Text("UID: $uid", style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 10.sp)
                                            }
                                            Spacer(modifier = Modifier.height(10.dp))
                                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                OutlinedButton(
                                                    onClick = {
                                                        authUser?.let {
                                                            JanSetuRepository.startAuthenticatedSync(it.uid, it.isAdmin)
                                                            actionFeedback = Pair("Cloud Firestore sync refreshed.", false)
                                                        }
                                                    },
                                                    shape = RoundedCornerShape(10.dp)
                                                ) {
                                                    Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                                    Spacer(modifier = Modifier.width(6.dp))
                                                    Text("Refresh Sync", fontSize = 12.sp)
                                                }
                                                Button(
                                                    onClick = onSwitchToCitizen,
                                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                                    shape = RoundedCornerShape(10.dp)
                                                ) {
                                                    Text("Citizen View", fontSize = 12.sp)
                                                }
                                            }
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(14.dp))

                                    Card(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = CardBg),
                                        border = BorderStroke(1.dp, BorderLight)
                                    ) {
                                        Column(modifier = Modifier.padding(16.dp)) {
                                            Text("Interface Language", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = TextPrimary)
                                            Spacer(modifier = Modifier.height(8.dp))
                                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                AppLanguage.entries.forEach { lang ->
                                                    FilterChip(
                                                        selected = lang == language,
                                                        onClick = { onLanguageChange(lang) },
                                                        label = { Text(lang.label, fontSize = 12.sp) }
                                                    )
                                                }
                                            }
                                            Spacer(modifier = Modifier.height(14.dp))
                                            OutlinedButton(
                                                onClick = { showSignOutDialog = true },
                                                modifier = Modifier.fillMaxWidth(),
                                                border = BorderStroke(1.dp, DangerRed.copy(alpha = 0.45f)),
                                                colors = ButtonDefaults.outlinedButtonColors(contentColor = DangerRed),
                                                shape = RoundedCornerShape(10.dp)
                                            ) {
                                                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Text("Sign Out", fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }
                                }
                            }

                            OfficerSection.ANALYTICS -> Unit
                        }
                    }
                }
            }
        }
    }
}

private data class CategoryChartSlice(
    val category: ComplaintCategory,
    val shortLabel: String,
    val count: Int,
    val color: Color
)

@Composable
private fun OfficerComplaintCard(
    complaint: Complaint,
    language: AppLanguage,
    dateFormat: SimpleDateFormat,
    onOpenDetail: () -> Unit,
    onUpdateStatus: () -> Unit,
    onOverridePriority: () -> Unit,
    onAddNote: () -> Unit,
    onAssignDept: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp)
            .clickable { onOpenDetail() },
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(categoryIcon(complaint.category), contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(16.dp))
                    Text(complaint.id, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    PriorityBadge(complaint.effectivePriority, language.code)
                    StatusBadge(complaint.status, language.code)
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = complaint.title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
            if (complaint.subcategory.isNotBlank()) {
                Text(
                    text = "${complaint.category.getLocalizedName(language.code)} • ${complaint.subcategory}",
                    style = MaterialTheme.typography.labelSmall,
                    color = PrimaryBlue,
                    fontSize = 11.sp
                )
            }
            Text(
                text = "${complaint.locality} • ${complaint.assignedDepartment}",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary,
                fontSize = 11.sp,
                modifier = Modifier.padding(top = 2.dp)
            )
            Text(
                text = "Reported ${dateFormat.format(Date(complaint.createdAt))}",
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
                fontSize = 10.sp
            )

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                OutlinedButton(onClick = onUpdateStatus, shape = RoundedCornerShape(8.dp), contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Text("Status", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(onClick = onOverridePriority, shape = RoundedCornerShape(8.dp), contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Text("Priority", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(onClick = onAssignDept, shape = RoundedCornerShape(8.dp), contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Text("Department", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(onClick = onAddNote, shape = RoundedCornerShape(8.dp), contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Text("Note", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun IssueClusterReviewCard(
    cluster: IssueCluster,
    language: AppLanguage,
    onConfirmDuplicate: () -> Unit,
    onMarkInProgress: () -> Unit,
    onResolveCluster: () -> Unit,
    onDismissCluster: () -> Unit,
    onOpenComplaint: (String) -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(cluster.clusterCode, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                Surface(shape = RoundedCornerShape(8.dp), color = TealTint) {
                    Text(
                        text = cluster.status.displayName,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = TealAccent,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(cluster.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = TextPrimary)
            Text(
                text = "${cluster.category.getLocalizedName(language.code)} • ${cluster.areaLabel} • ${cluster.reportCount} linked report(s)",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary,
                modifier = Modifier.padding(top = 2.dp)
            )
            Spacer(modifier = Modifier.height(6.dp))
            PriorityBadge(cluster.severity, language.code)

            if (cluster.complaintIds.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    cluster.complaintIds.take(5).forEach { idOrDoc ->
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = SlateTint,
                            modifier = Modifier.clickable { onOpenComplaint(idOrDoc) }
                        ) {
                            Text(
                                text = "Inspect $idOrDoc",
                                style = MaterialTheme.typography.labelSmall,
                                color = PrimaryBlue,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Button(
                    onClick = onConfirmDuplicate,
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text("Confirm Duplicate", fontSize = 11.sp)
                }
                OutlinedButton(
                    onClick = onMarkInProgress,
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text("In Progress", fontSize = 11.sp)
                }
                OutlinedButton(
                    onClick = onResolveCluster,
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text("Resolve", fontSize = 11.sp)
                }
                OutlinedButton(
                    onClick = onDismissCluster,
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text("Separate Issues", fontSize = 11.sp)
                }
            }
        }
    }
}

@Composable
private fun EmptySectionCard(message: String) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight)
    ) {
        Text(
            text = message,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary,
            modifier = Modifier.padding(24.dp)
        )
    }
}

@Composable
private fun OfficerDesktopSidebar(
    activeSection: OfficerSection,
    onSectionChange: (OfficerSection) -> Unit,
    onSwitchToCitizen: () -> Unit
) {
    Column(
        modifier = Modifier
            .width(230.dp)
            .fillMaxHeight()
            .background(DeepBlue)
            .padding(16.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Column {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.padding(bottom = 24.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(PrimaryBlue),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.LocationCity, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                }
                Text(
                    text = "JanSetu",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }

            OfficerSection.entries.forEach { section ->
                val isSelected = activeSection == section
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (isSelected) PrimaryBlue else Color.Transparent)
                        .clickable { onSectionChange(section) }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Icon(
                        imageVector = section.icon,
                        contentDescription = null,
                        tint = if (isSelected) Color.White else Color(0xFF94A3B8),
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = section.label,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) Color.White else Color(0xFFCBD5E1),
                        fontSize = 13.sp
                    )
                }
                Spacer(modifier = Modifier.height(4.dp))
            }
        }

        Column(modifier = Modifier.padding(top = 16.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.padding(bottom = 10.dp)
            ) {
                Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(SuccessGreen))
                Text(
                    text = "Officer Control Centre",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFF94A3B8),
                    fontSize = 11.sp
                )
            }

            Button(
                onClick = onSwitchToCitizen,
                modifier = Modifier.fillMaxWidth().height(40.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B)),
                shape = RoundedCornerShape(10.dp)
            ) {
                Icon(Icons.AutoMirrored.Filled.CompareArrows, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Switch to Citizen View", fontSize = 11.sp, color = Color.White)
            }
        }
    }
}

@Composable
private fun OfficerTopHeader(
    searchQuery: String,
    onSearchChange: (String) -> Unit,
    officerName: String,
    department: String,
    urgentCount: Int,
    onOpenAlerts: () -> Unit,
    onSwitchToCitizen: () -> Unit,
    isWideScreen: Boolean
) {
    Surface(
        modifier = Modifier.fillMaxWidth().height(60.dp),
        color = Color.White,
        border = BorderStroke(1.dp, BorderLight)
    ) {
        Row(
            modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChange,
                placeholder = { Text("Search complaints...", fontSize = 12.sp, color = TextSecondary) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(16.dp)) },
                textStyle = LocalTextStyle.current.copy(color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium),
                modifier = Modifier.width(if (isWideScreen) 340.dp else 210.dp),
                singleLine = true,
                shape = RoundedCornerShape(10.dp),
                colors = janSetuTextFieldColors()
            )

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box {
                    IconButton(onClick = onOpenAlerts) {
                        Icon(Icons.Default.NotificationsNone, contentDescription = "Urgent Alerts", tint = TextSecondary, modifier = Modifier.size(20.dp))
                    }
                    if (urgentCount > 0) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(top = 6.dp, end = 6.dp)
                                .size(14.dp)
                                .clip(CircleShape)
                                .background(DangerRed),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(urgentCount.coerceAtMost(9).toString(), color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = SlateTint,
                    border = BorderStroke(1.dp, BorderLight),
                    modifier = Modifier.clickable { onSwitchToCitizen() }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(Icons.Default.AccountCircle, contentDescription = null, tint = DeepBlue, modifier = Modifier.size(18.dp))
                        Column {
                            Text(officerName.take(18), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextPrimary, fontSize = 11.sp, maxLines = 1)
                            Text(department.take(18), style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 9.sp, maxLines = 1)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun OfficerSummaryCard(
    label: String,
    count: Int,
    icon: ImageVector,
    tint: Color,
    bgTint: Color
) {
    Card(
        modifier = Modifier.width(172.dp),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Box(
                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(8.dp)).background(bgTint),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(18.dp))
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(text = label, style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(text = count.toString(), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
        }
    }
}

@Composable
private fun LegendItem(label: String, count: Int, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 10.sp, modifier = Modifier.width(86.dp), maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(count.toString(), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextPrimary, fontSize = 10.sp)
    }
}

@Composable
private fun PriorityBar(label: String, count: Int, color: Color, height: Dp) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(count.toString(), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = TextPrimary, fontSize = 10.sp)
        Spacer(modifier = Modifier.height(4.dp))
        Box(modifier = Modifier.width(22.dp).height(height).clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp)).background(color))
        Spacer(modifier = Modifier.height(4.dp))
        Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 9.sp)
    }
}

@Composable
private fun ActivityRow(
    id: String,
    action: String,
    time: String,
    iconTint: Color,
    iconBg: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
            .padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(modifier = Modifier.size(30.dp).clip(CircleShape).background(iconBg), contentAlignment = Alignment.Center) {
            Icon(Icons.AutoMirrored.Filled.Assignment, contentDescription = null, tint = iconTint, modifier = Modifier.size(16.dp))
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(id, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = PrimaryBlue)
            Text(action, style = MaterialTheme.typography.bodySmall, color = TextPrimary, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text(time, style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 10.sp)
    }
}
