package com.example.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.speech.RecognizerIntent
import android.util.Log
import android.widget.Toast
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
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Done
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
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
import coil.compose.AsyncImage
import com.example.ai.GeminiAiService
import com.example.data.JanSetuRepository
import com.example.data.UploadProgress
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.AiAnalysisResult
import com.example.model.Complaint
import com.example.model.ComplaintCategory
import com.example.model.DuplicateSuggestion
import com.example.ui.components.AiAnalysisCard
import com.example.ui.components.DuplicateAlertCard
import com.example.ui.components.JanSetuMapPicker
import com.example.ui.components.LocationSource
import com.example.ui.theme.AmberTint
import com.example.ui.theme.BlueTint
import com.example.ui.theme.BorderLight
import com.example.ui.theme.CardBg
import com.example.ui.theme.DangerRed
import com.example.ui.theme.DeepBlue
import com.example.ui.theme.MainBg
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.RedTint
import com.example.ui.theme.SlateTint
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.ui.theme.WarningAmber
import com.example.ui.theme.janSetuTextFieldColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

private suspend fun loadScaledBitmapFromUri(context: Context, uriString: String?): Bitmap? {
    if (uriString.isNullOrBlank()) return null
    return withContext(Dispatchers.IO) {
        try {
            val uri = Uri.parse(uriString)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val source = ImageDecoder.createSource(context.contentResolver, uri)
                ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                    val maxDim = maxOf(info.size.width, info.size.height).coerceAtLeast(1)
                    if (maxDim > 1024) {
                        val scale = 1024f / maxDim
                        decoder.setTargetSize(
                            (info.size.width * scale).toInt().coerceAtLeast(1),
                            (info.size.height * scale).toInt().coerceAtLeast(1)
                        )
                    }
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                }
            } else {
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    BitmapFactory.decodeStream(stream)
                }
            }
        } catch (e: Exception) {
            Log.w("SubmitComplaint", "Could not decode photo bitmap for Gemini: ${e.message}")
            null
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SubmitComplaintScreen(
    language: AppLanguage,
    initialCategory: ComplaintCategory? = null,
    onNavigateBack: () -> Unit,
    onViewComplaint: (String) -> Unit,
    onTrackComplaint: (String) -> Unit
) {
    val coroutineScope = rememberCoroutineScope()
    val context = LocalContext.current

    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf(initialCategory ?: ComplaintCategory.ROADS) }
    var selectedSubcategory by remember(selectedCategory) {
        mutableStateOf(selectedCategory.subcategories.firstOrNull().orEmpty())
    }
    var locality by remember { mutableStateOf("") }
    var ward by remember { mutableStateOf("") }
    var citizenContact by remember { mutableStateOf("") }
    val selectedPhotos = remember { mutableStateListOf<String>() }
    var latitude by remember { mutableStateOf<Double?>(null) }
    var longitude by remember { mutableStateOf<Double?>(null) }
    var locationSource by remember { mutableStateOf(LocationSource.UNSET) }

    var currentStep by remember { mutableIntStateOf(1) }

    var titleError by remember { mutableStateOf<String?>(null) }
    var descError by remember { mutableStateOf<String?>(null) }
    var localityError by remember { mutableStateOf<String?>(null) }
    var submitError by remember { mutableStateOf<String?>(null) }

    // AI & Duplicates state
    var isAnalyzingAi by remember { mutableStateOf(false) }
    var aiAnalysisResult by remember { mutableStateOf<AiAnalysisResult?>(null) }
    var aiError by remember { mutableStateOf<String?>(null) }
    var duplicateSuggestions by remember { mutableStateOf<List<DuplicateSuggestion>>(emptyList()) }

    // Inline AI Civic Assistant streaming Q&A
    var assistantQuestion by remember { mutableStateOf("") }
    var assistantAnswer by remember { mutableStateOf("") }
    var isStreamingAssistant by remember { mutableStateOf(false) }
    var assistantError by remember { mutableStateOf<String?>(null) }

    var isSubmitting by remember { mutableStateOf(false) }
    var uploadProgress by remember { mutableStateOf<UploadProgress?>(null) }
    var submittedComplaint by remember { mutableStateOf<Complaint?>(null) }
    var cameraPermissionDenied by remember { mutableStateOf(false) }

    val cameraLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicturePreview()
    ) { bitmap: Bitmap? ->
        if (bitmap != null && selectedPhotos.size < 4) {
            try {
                val file = File(context.cacheDir, "jansetu_camera_${System.currentTimeMillis()}.jpg")
                FileOutputStream(file).use { out ->
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 92, out)
                }
                selectedPhotos.add(Uri.fromFile(file).toString())
                cameraPermissionDenied = false
            } catch (e: Exception) {
                Log.e("Camera", "Failed to save camera image", e)
            }
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            cameraPermissionDenied = false
            cameraLauncher.launch(null)
        } else {
            cameraPermissionDenied = true
        }
    }

    // Google Play Policy Compliant Android Photo Picker (no storage permissions)
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(4)
    ) { uris: List<Uri> ->
        uris.forEach { uri ->
            val str = uri.toString()
            if (selectedPhotos.size < 4 && str !in selectedPhotos) {
                selectedPhotos.add(str)
            }
        }
    }

    // Speech-to-text voice description launcher
    val voiceLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val spoken = matches?.firstOrNull()?.trim()
            if (!spoken.isNullOrBlank()) {
                description = if (description.isBlank()) spoken else "${description.trim()} $spoken"
                if (descError != null) descError = null
            }
        }
    }

    fun launchVoiceInput() {
        val localeTag = when (language) {
            AppLanguage.HINDI -> "hi-IN"
            AppLanguage.MARATHI -> "mr-IN"
            AppLanguage.ENGLISH -> "en-IN"
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, localeTag)
            putExtra(RecognizerIntent.EXTRA_PROMPT, Localization.t("description_hint", language))
        }
        try {
            voiceLauncher.launch(intent)
        } catch (_: Exception) {
            Toast.makeText(context, "Voice input is not available on this device.", Toast.LENGTH_SHORT).show()
        }
    }

    fun triggerAiAnalysis() {
        coroutineScope.launch {
            isAnalyzingAi = true
            aiError = null

            val firstBitmap = loadScaledBitmapFromUri(context, selectedPhotos.firstOrNull())
            val result = GeminiAiService.analyzeComplaint(
                title = title.ifBlank { selectedSubcategory.ifBlank { selectedCategory.displayName } },
                description = description.ifBlank { title.ifBlank { selectedCategory.displayName } },
                selectedCategory = selectedCategory,
                locality = locality.ifBlank { "City Municipal Area" },
                languageCode = language.code,
                photoBitmap = firstBitmap
            )

            result.onSuccess { analysis ->
                aiAnalysisResult = analysis
            }.onFailure { err ->
                aiError = err.localizedMessage ?: "AI analysis unavailable right now. You can still submit your report."
            }

            duplicateSuggestions = JanSetuRepository.findPossibleDuplicates(
                title = title,
                description = description,
                category = selectedCategory,
                locality = locality,
                latitude = latitude,
                longitude = longitude,
                photoUris = selectedPhotos.toList()
            )
            isAnalyzingAi = false
        }
    }

    fun askAssistant() {
        val question = assistantQuestion.trim()
        if (question.isBlank() || isStreamingAssistant) return
        val issueContext = buildString {
            append("Category: ${selectedCategory.displayName}; ")
            if (selectedSubcategory.isNotBlank()) append("Subcategory: $selectedSubcategory; ")
            if (title.isNotBlank()) append("Title: $title; ")
            if (locality.isNotBlank()) append("Area: $locality; ")
            if (description.isNotBlank()) append("Details: $description")
        }
        coroutineScope.launch {
            isStreamingAssistant = true
            assistantError = null
            assistantAnswer = ""
            assistantQuestion = ""
            GeminiAiService.streamAssistantReply(
                question = question,
                issueContext = issueContext,
                languageCode = language.code
            ).catch { err ->
                assistantError = err.localizedMessage ?: "AI assistant request failed. Please retry."
                isStreamingAssistant = false
            }.collect { chunk ->
                assistantAnswer += chunk
            }
            isStreamingAssistant = false
        }
    }

    fun submitForm() {
        var hasError = false
        if (title.trim().length < 3) {
            titleError = Localization.t("error_title_required", language)
            hasError = true
        } else {
            titleError = null
        }

        if (description.trim().length < 10) {
            descError = Localization.t("error_desc_required", language)
            hasError = true
        } else {
            descError = null
        }

        if (locality.trim().length < 2) {
            localityError = Localization.t("error_location_required", language)
            hasError = true
        } else {
            localityError = null
        }

        if (hasError || isSubmitting) return

        coroutineScope.launch {
            isSubmitting = true
            submitError = null
            uploadProgress = null

            val finalAi = aiAnalysisResult ?: run {
                val bmp = loadScaledBitmapFromUri(context, selectedPhotos.firstOrNull())
                GeminiAiService.analyzeComplaint(
                    title = title,
                    description = description,
                    selectedCategory = selectedCategory,
                    locality = locality,
                    languageCode = language.code,
                    photoBitmap = bmp
                ).getOrNull()
            }

            val submitResult = JanSetuRepository.submitComplaint(
                title = title,
                description = description,
                category = selectedCategory,
                subcategory = selectedSubcategory,
                locality = locality,
                ward = ward,
                latitude = latitude,
                longitude = longitude,
                photoUris = selectedPhotos.toList(),
                citizenContact = citizenContact.ifBlank { null },
                aiAnalysis = finalAi,
                context = context,
                onUploadProgress = { uploadProgress = it }
            )

            submitResult.onSuccess { created ->
                submittedComplaint = created
            }.onFailure { err ->
                submitError = err.localizedMessage ?: "Unable to upload photos or save complaint."
            }
            uploadProgress = null
            isSubmitting = false
        }
    }

    submittedComplaint?.let { complaint ->
        AlertDialog(
            onDismissRequest = { /* Require explicit button choice */ },
            icon = {
                Icon(
                    imageVector = Icons.Default.CheckCircle,
                    contentDescription = null,
                    tint = SuccessGreen,
                    modifier = Modifier.size(42.dp)
                )
            },
            title = {
                Text(
                    text = Localization.t("submit_success_title", language),
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            },
            text = {
                Column {
                    Text(
                        text = Localization.t("submit_success_msg", language),
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = SlateTint,
                        border = BorderStroke(1.dp, BorderLight),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = "Tracking ID: ${complaint.id}",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = PrimaryBlue
                            )
                            Text(
                                text = "Category: ${complaint.category.getLocalizedName(language.code)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextPrimary
                            )
                            Text(
                                text = "Priority: ${complaint.effectivePriority.getLocalizedName(language.code)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val id = complaint.id
                        submittedComplaint = null
                        onViewComplaint(id)
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                    modifier = Modifier.testTag("dialog_view_complaint")
                ) {
                    Text(Localization.t("btn_view_complaint", language))
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = {
                        val id = complaint.id
                        submittedComplaint = null
                        onTrackComplaint(id)
                    },
                    modifier = Modifier.testTag("dialog_track_complaint")
                ) {
                    Text(Localization.t("btn_track_publicly", language))
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MainBg)
            .testTag("submit_complaint_screen")
    ) {
        TopAppBar(
            title = {
                Text(
                    text = Localization.t("report_heading", language),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            },
            navigationIcon = {
                IconButton(onClick = onNavigateBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back",
                        tint = TextPrimary
                    )
                }
            },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.White)
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                for (step in 1..5) {
                    val isActive = step == currentStep
                    val isPast = step < currentStep

                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(
                                when {
                                    isActive -> PrimaryBlue
                                    isPast -> Color(0xFF93C5FD)
                                    else -> CardBg
                                }
                            )
                            .border(
                                width = 1.dp,
                                color = if (isActive || isPast) PrimaryBlue else BorderLight,
                                shape = CircleShape
                            )
                            .clickable { currentStep = step },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = step.toString(),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = if (isActive || isPast) Color.White else TextSecondary
                        )
                    }

                    if (step < 5) {
                        Box(
                            modifier = Modifier
                                .width(36.dp)
                                .height(2.dp)
                                .background(if (step < currentStep) PrimaryBlue else BorderLight)
                        )
                    }
                }
            }

            Text(
                text = when (currentStep) {
                    1 -> "Step 1: Issue Details"
                    2 -> "Step 2: Category & Subcategory"
                    3 -> "Step 3: Photo Evidence"
                    4 -> "Step 4: Location & Contact"
                    else -> "Step 5: AI Analysis & Final Review"
                },
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = DeepBlue,
                modifier = Modifier.padding(bottom = 12.dp)
            )

            // Step 1 Card
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = Localization.t("title_label", language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = title,
                        onValueChange = {
                            title = it
                            if (titleError != null) titleError = null
                        },
                        placeholder = { Text(Localization.t("title_hint", language), fontSize = 13.sp, color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(
                            color = TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("input_title"),
                        isError = titleError != null,
                        supportingText = { titleError?.let { Text(it, color = MaterialTheme.colorScheme.error) } },
                        singleLine = true,
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = Localization.t("description_label", language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = description,
                        onValueChange = {
                            description = it.take(500)
                            if (descError != null) descError = null
                        },
                        placeholder = { Text(Localization.t("description_hint", language), fontSize = 13.sp, color = TextSecondary) },
                        trailingIcon = {
                            IconButton(
                                onClick = { launchVoiceInput() },
                                modifier = Modifier.testTag("btn_voice_input")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Mic,
                                    contentDescription = "Voice Input",
                                    tint = PrimaryBlue
                                )
                            }
                        },
                        textStyle = LocalTextStyle.current.copy(
                            color = TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Normal
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(110.dp)
                            .testTag("input_description"),
                        isError = descError != null,
                        supportingText = {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                descError?.let { Text(it, color = MaterialTheme.colorScheme.error) } ?: Spacer(Modifier.width(1.dp))
                                Text("${description.length}/500", color = TextSecondary, fontSize = 11.sp)
                            }
                        },
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )
                }
            }

            // Step 2 Card: Category & Subcategory
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = Localization.t("category_label", language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ComplaintCategory.entries.forEach { category ->
                            val selected = category == selectedCategory
                            FilterChip(
                                selected = selected,
                                onClick = {
                                    selectedCategory = category
                                    selectedSubcategory = category.subcategories.firstOrNull().orEmpty()
                                },
                                label = { Text(category.getLocalizedName(language.code), fontSize = 12.sp) },
                                leadingIcon = if (selected) {
                                    { Icon(Icons.Default.Done, contentDescription = null, modifier = Modifier.size(14.dp)) }
                                } else null,
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = PrimaryBlue,
                                    selectedLabelColor = Color.White
                                ),
                                shape = RoundedCornerShape(10.dp)
                            )
                        }
                    }

                    if (selectedCategory.subcategories.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "Specific Issue Type",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = TextSecondary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            selectedCategory.subcategories.forEach { sub ->
                                val isSubSelected = selectedSubcategory == sub
                                FilterChip(
                                    selected = isSubSelected,
                                    onClick = { selectedSubcategory = sub },
                                    label = { Text(sub, fontSize = 11.sp) },
                                    shape = RoundedCornerShape(8.dp)
                                )
                            }
                        }
                    }
                }
            }

            // Step 3 Card: Photo Evidence (Camera + Android Photo Picker, up to 4 photos)
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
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
                            text = Localization.t("photo_label", language),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Text(
                            text = "${selectedPhotos.size}/4 photos",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary
                        )
                    }
                    Spacer(modifier = Modifier.height(10.dp))

                    if (selectedPhotos.isNotEmpty()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(bottom = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            selectedPhotos.forEach { photoUri ->
                                Box(
                                    modifier = Modifier
                                        .size(86.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(SlateTint)
                                        .border(1.dp, BorderLight, RoundedCornerShape(12.dp))
                                ) {
                                    AsyncImage(
                                        model = photoUri,
                                        contentDescription = "Selected Photo",
                                        modifier = Modifier.fillMaxSize(),
                                        contentScale = ContentScale.Crop
                                    )
                                    IconButton(
                                        onClick = { selectedPhotos.remove(photoUri) },
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .padding(4.dp)
                                            .background(Color.Black.copy(alpha = 0.6f), CircleShape)
                                            .size(22.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Close,
                                            contentDescription = "Remove photo",
                                            tint = Color.White,
                                            modifier = Modifier.size(12.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(86.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .border(1.dp, PrimaryBlue, RoundedCornerShape(12.dp))
                                .background(BlueTint)
                                .clickable(enabled = selectedPhotos.size < 4) {
                                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                                }
                                .testTag("camera_take_photo_button"),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(
                                    imageVector = Icons.Default.PhotoCamera,
                                    contentDescription = "Take Photo with Camera",
                                    tint = PrimaryBlue,
                                    modifier = Modifier.size(24.dp)
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "Camera",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = PrimaryBlue
                                )
                            }
                        }

                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(86.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .border(1.dp, BorderLight, RoundedCornerShape(12.dp))
                                .background(CardBg)
                                .clickable(enabled = selectedPhotos.size < 4) {
                                    photoPickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                }
                                .testTag("gallery_pick_photo_button"),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(
                                    imageVector = Icons.Default.AddPhotoAlternate,
                                    contentDescription = "Pick Photo from Gallery",
                                    tint = TextPrimary,
                                    modifier = Modifier.size(24.dp)
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "Photo Picker",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Medium,
                                    color = TextPrimary
                                )
                            }
                        }
                    }

                    if (cameraPermissionDenied) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Surface(shape = RoundedCornerShape(8.dp), color = AmberTint) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(Icons.Default.PhotoCamera, contentDescription = null, tint = WarningAmber, modifier = Modifier.size(16.dp))
                                Text(
                                    text = "Camera permission needed to snap evidence. You can also use Photo Picker.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = DeepBlue,
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                }
            }

            // Step 4 Card: Location & Contact
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Step 4: Location & Maps",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Text(
                        text = "Capture real GPS coordinates, search an address, choose a city zone, or tap the schematic pinboard.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        modifier = Modifier.padding(top = 2.dp, bottom = 12.dp)
                    )

                    JanSetuMapPicker(
                        locality = locality,
                        ward = ward,
                        latitude = latitude,
                        longitude = longitude,
                        locationSource = locationSource,
                        onLocationSelected = { newLoc, newWard, lat, lng, source ->
                            locality = newLoc
                            ward = newWard
                            latitude = lat
                            longitude = lng
                            locationSource = source
                            if (localityError != null) localityError = null
                        },
                        modifier = Modifier.padding(bottom = 14.dp)
                    )

                    Text(
                        text = Localization.t("location_label", language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = locality,
                        onValueChange = {
                            locality = it
                            if (localityError != null) localityError = null
                        },
                        placeholder = { Text(Localization.t("location_hint", language), fontSize = 13.sp, color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(
                            color = TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("input_locality"),
                        isError = localityError != null,
                        supportingText = { localityError?.let { Text(it, color = MaterialTheme.colorScheme.error) } },
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = Localization.t("ward_label", language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = ward,
                        onValueChange = { ward = it },
                        placeholder = { Text(Localization.t("ward_hint", language), fontSize = 13.sp, color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(
                            color = TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = Localization.t("contact_label", language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = citizenContact,
                        onValueChange = { citizenContact = it },
                        placeholder = { Text(Localization.t("contact_hint", language), fontSize = 13.sp, color = TextSecondary) },
                        textStyle = LocalTextStyle.current.copy(
                            color = TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        supportingText = {
                            Text(
                                text = Localization.t("contact_privacy_note", language),
                                color = TextSecondary,
                                fontSize = 11.sp
                            )
                        },
                        shape = RoundedCornerShape(10.dp),
                        colors = janSetuTextFieldColors()
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // AI Civic Assistant Card (preserved layout + multimodal Gemini AI Logic + streaming Q&A)
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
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
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(20.dp))
                            Text(
                                text = "AI Civic Assistant",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = DeepBlue
                            )
                        }

                        Button(
                            onClick = { triggerAiAnalysis() },
                            enabled = !isAnalyzingAi,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = BlueTint, contentColor = PrimaryBlue),
                            modifier = Modifier.testTag("btn_analyze_ai")
                        ) {
                            if (isAnalyzingAi) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), color = PrimaryBlue, strokeWidth = 2.dp)
                            } else {
                                Text(Localization.t("btn_analyze_ai", language), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    aiError?.let { err ->
                        Spacer(modifier = Modifier.height(10.dp))
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = RedTint,
                            border = BorderStroke(1.dp, Color(0xFFFECACA)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = err,
                                style = MaterialTheme.typography.bodySmall,
                                color = DangerRed,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }

                    aiAnalysisResult?.let { aiResult ->
                        Spacer(modifier = Modifier.height(12.dp))
                        AiAnalysisCard(
                            aiAnalysis = aiResult,
                            language = language,
                            duplicateSuggestions = duplicateSuggestions,
                            onApplyCategory = { suggested ->
                                selectedCategory = suggested
                                selectedSubcategory = suggested.subcategories.firstOrNull().orEmpty()
                            },
                            onInspectDuplicate = { dupId ->
                                onViewComplaint(dupId)
                            }
                        )
                    }

                    if (duplicateSuggestions.isNotEmpty() && aiAnalysisResult == null) {
                        DuplicateAlertCard(
                            duplicates = duplicateSuggestions,
                            language = language,
                            onInspect = { dupId -> onViewComplaint(dupId) }
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = BorderLight)
                    Spacer(modifier = Modifier.height(10.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedTextField(
                            value = assistantQuestion,
                            onValueChange = { assistantQuestion = it },
                            placeholder = {
                                Text(
                                    text = Localization.t("ai_chat_placeholder", language),
                                    fontSize = 12.sp,
                                    color = TextSecondary
                                )
                            },
                            textStyle = LocalTextStyle.current.copy(color = TextPrimary, fontSize = 13.sp),
                            singleLine = true,
                            shape = RoundedCornerShape(10.dp),
                            colors = janSetuTextFieldColors(),
                            modifier = Modifier
                                .weight(1f)
                                .testTag("ai_assistant_input")
                        )

                        Button(
                            onClick = { askAssistant() },
                            enabled = !isStreamingAssistant && assistantQuestion.isNotBlank(),
                            colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.testTag("ai_assistant_send")
                        ) {
                            if (isStreamingAssistant) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), color = Color.White, strokeWidth = 2.dp)
                            } else {
                                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = Localization.t("ai_chat_send", language), modifier = Modifier.size(16.dp))
                            }
                        }
                    }

                    assistantError?.let { err ->
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(text = err, style = MaterialTheme.typography.bodySmall, color = DangerRed)
                    }

                    if (assistantAnswer.isNotBlank()) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = SlateTint,
                            border = BorderStroke(1.dp, BorderLight),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = assistantAnswer,
                                style = MaterialTheme.typography.bodySmall,
                                color = TextPrimary,
                                lineHeight = 18.sp,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }
                }
            }

            if (isSubmitting && uploadProgress != null) {
                val prog = uploadProgress!!
                Spacer(modifier = Modifier.height(10.dp))
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = BlueTint,
                    border = BorderStroke(1.dp, PrimaryBlue.copy(alpha = 0.25f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = prog.label.ifBlank { "Uploading evidence to Firebase Storage..." },
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = DeepBlue
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        LinearProgressIndicator(
                            progress = { prog.overallFraction },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            submitError?.let { err ->
                Spacer(modifier = Modifier.height(10.dp))
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = RedTint,
                    border = BorderStroke(1.dp, Color(0xFFFECACA)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = err,
                        style = MaterialTheme.typography.bodySmall,
                        color = DangerRed,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = { submitForm() },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .testTag("btn_submit_complaint"),
                colors = ButtonDefaults.buttonColors(
                    containerColor = PrimaryBlue,
                    contentColor = Color.White
                ),
                shape = RoundedCornerShape(12.dp),
                enabled = !isSubmitting
            ) {
                if (isSubmitting) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        color = Color.White,
                        strokeWidth = 2.dp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (uploadProgress != null) "Uploading Photos..." else Localization.t("submitting", language),
                        fontWeight = FontWeight.Bold
                    )
                } else {
                    Text(
                        text = Localization.t("btn_submit_complaint", language),
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                }
            }

            Spacer(modifier = Modifier.height(40.dp))
        }
    }
}
