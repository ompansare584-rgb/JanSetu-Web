package com.example.ui.screens

import android.Manifest
import android.graphics.Bitmap
import android.net.Uri
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.NoteAdd
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Domain
import androidx.compose.material.icons.filled.ImageNotSupported
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PriorityHigh
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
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
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.example.auth.JanSetuAuthManager
import com.example.data.JanSetuRepository
import com.example.data.JanSetuStorageManager
import com.example.data.UploadProgress
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.CivicDepartment
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.example.model.PriorityLevel
import com.example.model.UserRole
import com.example.ui.components.AiAnalysisCard
import com.example.ui.components.PriorityBadge
import com.example.ui.components.StatusBadge
import com.example.ui.components.TimelineView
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ComplaintDetailScreen(
    complaintId: String,
    language: AppLanguage,
    currentRole: UserRole,
    onNavigateBack: () -> Unit,
    onNavigateTrack: (String) -> Unit
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val allComplaints by JanSetuRepository.complaints.collectAsState()
    val authUser by JanSetuAuthManager.currentUserState.collectAsState()
    val isAdmin = currentRole == UserRole.OFFICER && authUser?.isAdmin == true
    val viewerUid = authUser?.uid.orEmpty()

    val complaint = remember(allComplaints, complaintId) {
        JanSetuRepository.getComplaintById(complaintId)
    }

    val docKey = complaint?.docId?.ifBlank { complaint.id }.orEmpty()
    val internalNotes by remember(docKey, isAdmin) {
        JanSetuRepository.observeInternalNotes(docKey, isAdmin)
    }.collectAsState(initial = emptyList())

    val feedback by remember(docKey, viewerUid, isAdmin) {
        JanSetuRepository.observeComplaintFeedback(docKey, viewerUid, isAdmin)
    }.collectAsState(initial = null)

    val privateContact by remember(docKey, viewerUid, isAdmin) {
        JanSetuRepository.observePrivateContact(docKey, viewerUid, isAdmin)
    }.collectAsState(initial = null)

    val auditLogs by remember(docKey, isAdmin) {
        JanSetuRepository.observeAuditLogs(docKey, isAdmin)
    }.collectAsState(initial = emptyList())

    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault()) }

    var statusUpdatePhoto by remember { mutableStateOf<String?>(null) }
    var actionFeedbackMessage by remember { mutableStateOf<String?>(null) }

    val resolutionCameraLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicturePreview()
    ) { bitmap: Bitmap? ->
        if (bitmap != null) {
            try {
                val file = File(context.cacheDir, "jansetu_res_${System.currentTimeMillis()}.jpg")
                FileOutputStream(file).use { out ->
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 92, out)
                }
                statusUpdatePhoto = Uri.fromFile(file).toString()
            } catch (e: Exception) {
                Log.e("Camera", "Failed to save camera resolution photo", e)
            }
        }
    }

    val resolutionCameraPermission = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) resolutionCameraLauncher.launch(null)
    }

    val resolutionPhotoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        uri?.let { statusUpdatePhoto = it.toString() }
    }

    // Officer Dialog States
    var showStatusDialog by remember { mutableStateOf(false) }
    var selectedNewStatus by remember { mutableStateOf(ComplaintStatus.IN_PROGRESS) }
    var statusUpdateNote by remember { mutableStateOf("") }
    var rejectionReasonText by remember { mutableStateOf("") }
    var isUpdatingStatus by remember { mutableStateOf(false) }
    var statusUploadProgress by remember { mutableStateOf<UploadProgress?>(null) }
    var statusDialogError by remember { mutableStateOf<String?>(null) }

    var showPriorityDialog by remember { mutableStateOf(false) }
    var selectedNewPriority by remember { mutableStateOf(PriorityLevel.HIGH) }
    var priorityOverrideReason by remember { mutableStateOf("") }

    var showNoteDialog by remember { mutableStateOf(false) }
    var internalNoteText by remember { mutableStateOf("") }

    var showDeptDialog by remember { mutableStateOf(false) }
    var selectedDept by remember { mutableStateOf(CivicDepartment.GENERAL_ADMIN) }
    var deptNote by remember { mutableStateOf("") }

    var showCatDialog by remember { mutableStateOf(false) }
    var selectedCat by remember { mutableStateOf(ComplaintCategory.OTHER) }

    // Citizen feedback states
    var feedbackRating by remember { mutableIntStateOf(5) }
    var feedbackResolvedConfirmed by remember { mutableStateOf(true) }
    var feedbackComment by remember { mutableStateOf("") }
    var isSubmittingFeedback by remember { mutableStateOf(false) }

    val actorLabel = authUser?.displayName?.ifBlank { "Municipal Officer" } ?: "Municipal Officer"

    if (showStatusDialog && complaint != null) {
        AlertDialog(
            onDismissRequest = {
                if (!isUpdatingStatus) {
                    showStatusDialog = false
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
                        text = "${complaint.id} — ${complaint.title}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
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
                        placeholder = { Text("e.g. Field inspection completed, repair crew dispatched", color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 3,
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )

                    if (selectedNewStatus == ComplaintStatus.REJECTED) {
                        Spacer(modifier = Modifier.height(8.dp))
                        OutlinedTextField(
                            value = rejectionReasonText,
                            onValueChange = { rejectionReasonText = it },
                            enabled = !isUpdatingStatus,
                            label = { Text("Rejection Reason (min 5 chars) *") },
                            placeholder = { Text("e.g. Duplicate report or outside municipal jurisdiction", color = TextSecondary) },
                            textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                            modifier = Modifier.fillMaxWidth(),
                            maxLines = 2,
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
                            Button(
                                onClick = { resolutionCameraPermission.launch(Manifest.permission.CAMERA) },
                                enabled = !isUpdatingStatus,
                                modifier = Modifier.weight(1f),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text(if (statusUpdatePhoto != null) "Camera Ready" else "Take Photo", fontSize = 11.sp)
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
                                Text("Photo Picker", fontSize = 11.sp)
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
                    enabled = !isUpdatingStatus &&
                        (selectedNewStatus != ComplaintStatus.REJECTED || rejectionReasonText.trim().length >= 5),
                    onClick = {
                        isUpdatingStatus = true
                        statusDialogError = null
                        statusUploadProgress = null
                        coroutineScope.launch {
                            val res = JanSetuRepository.updateStatus(
                                idOrDocId = complaint.id,
                                newStatus = selectedNewStatus,
                                actor = actorLabel,
                                note = statusUpdateNote.ifBlank { "Status updated to ${selectedNewStatus.displayName}" },
                                resolutionPhotoUri = statusUpdatePhoto,
                                rejectionReason = if (selectedNewStatus == ComplaintStatus.REJECTED) rejectionReasonText else null,
                                context = context,
                                onUploadProgress = { statusUploadProgress = it }
                            )
                            isUpdatingStatus = false
                            statusUploadProgress = null
                            res.onSuccess {
                                actionFeedbackMessage = null
                                showStatusDialog = false
                                statusUpdateNote = ""
                                rejectionReasonText = ""
                                statusUpdatePhoto = null
                                statusDialogError = null
                            }.onFailure { err ->
                                val msg = err.localizedMessage ?: "Failed to update status."
                                statusDialogError = msg
                                actionFeedbackMessage = msg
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
                        showStatusDialog = false
                        statusDialogError = null
                        statusUploadProgress = null
                    }
                ) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    if (showPriorityDialog && complaint != null) {
        AlertDialog(
            onDismissRequest = { showPriorityDialog = false },
            title = {
                Text(Localization.t("dialog_override_priority_title", language), fontWeight = FontWeight.Bold, color = TextPrimary)
            },
            text = {
                Column {
                    Text("Current Priority: ${complaint.effectivePriority.displayName}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    Spacer(modifier = Modifier.height(10.dp))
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
                        coroutineScope.launch {
                            JanSetuRepository.overridePriority(
                                idOrDocId = complaint.id,
                                newPriority = selectedNewPriority,
                                actor = actorLabel,
                                reason = priorityOverrideReason.ifBlank { "Officer review adjustment" }
                            ).onFailure {
                                actionFeedbackMessage = it.localizedMessage ?: "Failed to override priority."
                            }
                            showPriorityDialog = false
                            priorityOverrideReason = ""
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("confirm", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { showPriorityDialog = false }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    if (showNoteDialog && complaint != null) {
        AlertDialog(
            onDismissRequest = { showNoteDialog = false },
            title = {
                Text(Localization.t("dialog_internal_note_title", language), fontWeight = FontWeight.Bold, color = TextPrimary)
            },
            text = {
                Column {
                    Text("Notes added here are only visible to municipal administrators.", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = internalNoteText,
                        onValueChange = { internalNoteText = it },
                        label = { Text(Localization.t("dialog_internal_note_label", language)) },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        maxLines = 5,
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        coroutineScope.launch {
                            if (internalNoteText.trim().length >= 2) {
                                JanSetuRepository.addOfficerNote(
                                    idOrDocId = complaint.id,
                                    author = actorLabel,
                                    note = internalNoteText
                                ).onFailure {
                                    actionFeedbackMessage = it.localizedMessage ?: "Failed to add note."
                                }
                            }
                            showNoteDialog = false
                            internalNoteText = ""
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("btn_add_note", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { showNoteDialog = false }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    if (showDeptDialog && complaint != null) {
        AlertDialog(
            onDismissRequest = { showDeptDialog = false },
            title = { Text("Assign Department", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                Column {
                    CivicDepartment.entries.forEach { dept ->
                        FilterChip(
                            selected = selectedDept == dept,
                            onClick = { selectedDept = dept },
                            label = { Text(dept.displayName, fontSize = 12.sp) },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = deptNote,
                        onValueChange = { deptNote = it },
                        label = { Text("Assignment Note (Optional)") },
                        textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        coroutineScope.launch {
                            JanSetuRepository.reassignDepartment(
                                idOrDocId = complaint.id,
                                newDepartment = selectedDept,
                                actor = actorLabel,
                                note = deptNote
                            ).onFailure {
                                actionFeedbackMessage = it.localizedMessage ?: "Failed to assign department."
                            }
                            showDeptDialog = false
                            deptNote = ""
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("confirm", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeptDialog = false }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    if (showCatDialog && complaint != null) {
        AlertDialog(
            onDismissRequest = { showCatDialog = false },
            title = { Text("Override Category", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                Column {
                    ComplaintCategory.entries.forEach { cat ->
                        FilterChip(
                            selected = selectedCat == cat,
                            onClick = { selectedCat = cat },
                            label = { Text(cat.getLocalizedName(language.code), fontSize = 12.sp) },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        coroutineScope.launch {
                            JanSetuRepository.overrideCategory(
                                idOrDocId = complaint.id,
                                newCategory = selectedCat,
                                actor = actorLabel
                            ).onFailure {
                                actionFeedbackMessage = it.localizedMessage ?: "Failed to update category."
                            }
                            showCatDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(Localization.t("confirm", language))
                }
            },
            dismissButton = {
                TextButton(onClick = { showCatDialog = false }) {
                    Text(Localization.t("cancel", language))
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MainBg)
            .testTag("complaint_detail_screen")
    ) {
        TopAppBar(
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = complaint?.id ?: Localization.t("complaint_details_title", language),
                        fontWeight = FontWeight.Bold,
                        color = DeepBlue
                    )
                    if (isAdmin) {
                        Surface(shape = RoundedCornerShape(8.dp), color = SlateTint) {
                            Text(
                                text = "OFFICER VIEW",
                                style = MaterialTheme.typography.labelSmall,
                                color = DeepBlue,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
            },
            navigationIcon = {
                IconButton(onClick = onNavigateBack) {
                    Icon(imageVector = Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
            },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.White)
        )

        if (complaint == null) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(text = "Complaint not found.", color = TextSecondary)
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp)
            ) {
                actionFeedbackMessage?.let { msg ->
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = RedTint,
                        border = BorderStroke(1.dp, Color(0xFFFECACA)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 12.dp)
                    ) {
                        Text(text = msg, color = DangerRed, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(10.dp))
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        StatusBadge(complaint.status, language.code)
                        PriorityBadge(complaint.effectivePriority, language.code)
                    }
                    Text(
                        text = dateFormat.format(Date(complaint.createdAt)),
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = complaint.title,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = TextPrimary
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(shape = RoundedCornerShape(8.dp), color = BlueTint) {
                        Text(
                            text = buildString {
                                append(complaint.category.getLocalizedName(language.code))
                                if (complaint.subcategory.isNotBlank()) append(" • ${complaint.subcategory}")
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = PrimaryBlue,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.LocationOn, contentDescription = null, modifier = Modifier.size(16.dp), tint = TextSecondary)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "${complaint.locality} • ${complaint.ward}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }

                if (complaint.assignedDepartment.isNotBlank()) {
                    Text(
                        text = "${Localization.t("ai_suggested_dept", language)}: ${complaint.assignedDepartment}",
                        style = MaterialTheme.typography.labelSmall,
                        color = DeepBlue,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                }

                if (isAdmin) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFFF0F4FF)),
                        border = BorderStroke(1.dp, Color(0xFFD4E2FF))
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(Icons.Default.Shield, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(18.dp))
                                Text("Officer Operations Control", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = DeepBlue)
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Button(
                                    onClick = {
                                        selectedNewStatus = complaint.status
                                        showStatusDialog = true
                                    },
                                    modifier = Modifier.weight(1f),
                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Icon(Icons.Default.SwapHoriz, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Status", fontSize = 11.sp)
                                }

                                OutlinedButton(
                                    onClick = {
                                        selectedNewPriority = complaint.effectivePriority
                                        showPriorityDialog = true
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Icon(Icons.Default.PriorityHigh, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Priority", fontSize = 11.sp)
                                }

                                OutlinedButton(
                                    onClick = { showNoteDialog = true },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Icon(Icons.AutoMirrored.Filled.NoteAdd, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Note", fontSize = 11.sp)
                                }
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        selectedDept = CivicDepartment.fromRaw(complaint.assignedDepartment)
                                        showDeptDialog = true
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Icon(Icons.Default.Domain, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Assign Dept", fontSize = 11.sp)
                                }
                                OutlinedButton(
                                    onClick = {
                                        selectedCat = complaint.category
                                        showCatDialog = true
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Icon(Icons.Default.Category, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Category", fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                val photos = complaint.allPhotoUris
                if (photos.isNotEmpty()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = Localization.t("evidence_photo", language),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        if (JanSetuStorageManager.hasAnyLegacyLocalAttachment(photos)) {
                            Surface(shape = RoundedCornerShape(6.dp), color = SlateTint) {
                                Text(
                                    text = "Legacy Local URI",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextSecondary,
                                    fontSize = 10.sp,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    if (photos.size == 1) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(200.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(SlateTint)
                                .border(1.dp, BorderLight, RoundedCornerShape(14.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            SubcomposeAsyncImage(
                                model = photos.first(),
                                contentDescription = "Complaint Photo Evidence",
                                modifier = Modifier.fillMaxSize(),
                                contentScale = ContentScale.Crop,
                                error = {
                                    Column(
                                        modifier = Modifier.fillMaxSize().padding(16.dp),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Icon(Icons.Default.ImageNotSupported, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(28.dp))
                                        Spacer(modifier = Modifier.height(6.dp))
                                        Text(
                                            text = Localization.t("photo_local_unavailable", language),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TextSecondary
                                        )
                                    }
                                }
                            )
                        }
                    } else {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            photos.forEach { uri ->
                                Box(
                                    modifier = Modifier
                                        .width(220.dp)
                                        .height(160.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(SlateTint)
                                        .border(1.dp, BorderLight, RoundedCornerShape(14.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    SubcomposeAsyncImage(
                                        model = uri,
                                        contentDescription = "Complaint Photo Evidence",
                                        modifier = Modifier.fillMaxSize(),
                                        contentScale = ContentScale.Crop,
                                        error = {
                                            Column(
                                                modifier = Modifier.fillMaxSize().padding(12.dp),
                                                verticalArrangement = Arrangement.Center,
                                                horizontalAlignment = Alignment.CenterHorizontally
                                            ) {
                                                Icon(Icons.Default.ImageNotSupported, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(24.dp))
                                                Spacer(modifier = Modifier.height(4.dp))
                                                Text(
                                                    text = Localization.t("photo_local_unavailable", language),
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = TextSecondary
                                                )
                                            }
                                        }
                                    )
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = CardBg),
                    border = BorderStroke(1.dp, BorderLight),
                    elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text("Citizen Report Description", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = TextSecondary)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(text = complaint.description, style = MaterialTheme.typography.bodyMedium, color = TextPrimary, lineHeight = 22.sp)

                        if (!privateContact.isNullOrBlank()) {
                            Spacer(modifier = Modifier.height(12.dp))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(Icons.Default.Person, contentDescription = null, modifier = Modifier.size(16.dp), tint = TealAccent)
                                Text(
                                    text = "Citizen Contact: $privateContact",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = DeepBlue,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        } else if (!isAdmin) {
                            Spacer(modifier = Modifier.height(10.dp))
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(Icons.Default.Lock, contentDescription = null, modifier = Modifier.size(15.dp), tint = TextSecondary)
                                Text(
                                    text = Localization.t("track_privacy_badge", language),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary,
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                }

                complaint.aiAnalysis?.let { ai ->
                    Spacer(modifier = Modifier.height(16.dp))
                    AiAnalysisCard(aiAnalysis = ai, language = language)
                }

                if (complaint.status == ComplaintStatus.REJECTED && !complaint.rejectionReason.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = RedTint),
                        border = BorderStroke(1.dp, Color(0xFFFECACA))
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(Icons.Default.Cancel, contentDescription = null, tint = DangerRed, modifier = Modifier.size(20.dp))
                                Text(ComplaintStatus.REJECTED.getLocalizedName(language.code), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = DangerRed)
                            }
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(complaint.rejectionReason, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                        }
                    }
                }

                if (complaint.status == ComplaintStatus.RESOLVED && !complaint.resolutionNote.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = GreenTint),
                        border = BorderStroke(1.dp, Color(0xFFBBF7D0))
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(Icons.Default.CheckCircle, contentDescription = null, tint = SuccessGreen, modifier = Modifier.size(20.dp))
                                Text(
                                    text = Localization.t("resolution_evidence", language),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = SuccessGreen
                                )
                            }
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(text = complaint.resolutionNote, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)

                            complaint.resolutionPhotoUri?.let { resPhoto ->
                                Spacer(modifier = Modifier.height(10.dp))
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(160.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(SlateTint),
                                    contentAlignment = Alignment.Center
                                ) {
                                    SubcomposeAsyncImage(
                                        model = resPhoto,
                                        contentDescription = "Resolution Proof Photo",
                                        modifier = Modifier.fillMaxSize(),
                                        contentScale = ContentScale.Crop,
                                        error = {
                                            Column(
                                                modifier = Modifier.fillMaxSize().padding(12.dp),
                                                verticalArrangement = Arrangement.Center,
                                                horizontalAlignment = Alignment.CenterHorizontally
                                            ) {
                                                Icon(Icons.Default.ImageNotSupported, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(24.dp))
                                                Spacer(modifier = Modifier.height(4.dp))
                                                Text(
                                                    text = Localization.t("photo_local_unavailable", language),
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = TextSecondary
                                                )
                                            }
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                // Citizen Post-Resolution Feedback Card (strictly enabled after RESOLVED for owner)
                if (complaint.status == ComplaintStatus.RESOLVED && (complaint.reporterUid == viewerUid || feedback != null)) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = CardBg),
                        border = BorderStroke(1.dp, BorderLight)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text(
                                text = Localization.t("feedback_title", language),
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = DeepBlue
                            )
                            Spacer(modifier = Modifier.height(8.dp))

                            val existingFeedback = feedback
                            if (existingFeedback != null) {
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    repeat(5) { idx ->
                                        Icon(
                                            imageVector = if (idx < existingFeedback.rating) Icons.Default.Star else Icons.Default.StarBorder,
                                            contentDescription = null,
                                            tint = WarningAmber,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = if (existingFeedback.resolvedConfirmed) "Resolution confirmed by citizen." else "Citizen requested follow-up inspection.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextPrimary,
                                    modifier = Modifier.padding(top = 6.dp)
                                )
                                if (existingFeedback.comment.isNotBlank()) {
                                    Text(
                                        text = existingFeedback.comment,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary,
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }
                            } else if (complaint.reporterUid == viewerUid) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    for (star in 1..5) {
                                        Icon(
                                            imageVector = if (star <= feedbackRating) Icons.Default.Star else Icons.Default.StarBorder,
                                            contentDescription = "Rate $star stars",
                                            tint = WarningAmber,
                                            modifier = Modifier
                                                .size(28.dp)
                                                .clickable { feedbackRating = star }
                                        )
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Checkbox(
                                        checked = feedbackResolvedConfirmed,
                                        onCheckedChange = { feedbackResolvedConfirmed = it }
                                    )
                                    Text("Confirm issue has been resolved satisfactorily", style = MaterialTheme.typography.bodySmall, color = TextPrimary)
                                }
                                OutlinedTextField(
                                    value = feedbackComment,
                                    onValueChange = { feedbackComment = it },
                                    placeholder = { Text("Optional comment on repair quality...", fontSize = 12.sp, color = TextSecondary) },
                                    textStyle = LocalTextStyle.current.copy(color = TextPrimary),
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(10.dp),
                                    colors = janSetuTextFieldColors()
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                Button(
                                    enabled = !isSubmittingFeedback,
                                    onClick = {
                                        coroutineScope.launch {
                                            isSubmittingFeedback = true
                                            JanSetuRepository.addCitizenFeedback(
                                                idOrDocId = complaint.id,
                                                rating = feedbackRating,
                                                resolvedConfirmed = feedbackResolvedConfirmed,
                                                comment = feedbackComment
                                            ).onFailure {
                                                actionFeedbackMessage = it.localizedMessage ?: "Failed to save feedback."
                                            }
                                            isSubmittingFeedback = false
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Text(Localization.t("feedback_submit", language), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }

                // Staff Internal Notes & Audit Logs (strictly gated to verified Officer mode)
                if (isAdmin && internalNotes.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = CardBg),
                        border = BorderStroke(1.dp, BorderLight)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text(
                                text = Localization.t("internal_notes_title", language),
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = DeepBlue
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            internalNotes.forEach { note ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = SlateTint,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 4.dp)
                                ) {
                                    Column(modifier = Modifier.padding(10.dp)) {
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(note.author, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = DeepBlue)
                                            if (note.timestamp > 0L) {
                                                Text(dateFormat.format(Date(note.timestamp)), style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                            }
                                        }
                                        Text(note.note, style = MaterialTheme.typography.bodySmall, color = TextPrimary, modifier = Modifier.padding(top = 2.dp))
                                    }
                                }
                            }
                        }
                    }
                }

                if (isAdmin && auditLogs.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(14.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = CardBg),
                        border = BorderStroke(1.dp, BorderLight)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text("Admin Audit Trail", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = DeepBlue)
                            Spacer(modifier = Modifier.height(8.dp))
                            auditLogs.take(6).forEach { logEntry ->
                                Text(
                                    text = "• [${logEntry.action}] ${logEntry.details} (${logEntry.actorName})",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary,
                                    fontSize = 11.sp,
                                    modifier = Modifier.padding(vertical = 2.dp)
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))
                Text(
                    text = Localization.t("status_timeline", language),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary,
                    modifier = Modifier.padding(bottom = 12.dp)
                )

                TimelineView(
                    events = complaint.timeline,
                    currentStatus = complaint.status,
                    language = language
                )

                Spacer(modifier = Modifier.height(20.dp))

                OutlinedButton(
                    onClick = { onNavigateTrack(complaint.id) },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(Localization.t("btn_track_publicly", language), color = PrimaryBlue, fontWeight = FontWeight.SemiBold)
                }

                Spacer(modifier = Modifier.height(40.dp))
            }
        }
    }
}
