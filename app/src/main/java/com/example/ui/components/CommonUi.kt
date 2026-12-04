package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForwardIos
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Construction
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Park
import androidx.compose.material.icons.filled.RadioButtonUnchecked
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.AiAnalysisResult
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.example.model.DuplicateSuggestion
import com.example.model.PriorityLevel
import com.example.model.TimelineEvent
import com.example.model.UserRole
import com.example.ui.theme.AmberTint
import com.example.ui.theme.BlueTint
import com.example.ui.theme.BorderLight
import com.example.ui.theme.CardBg
import com.example.ui.theme.DangerRed
import com.example.ui.theme.DeepBlue
import com.example.ui.theme.GreenTint
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.RedTint
import com.example.ui.theme.SlateTint
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TealAccent
import com.example.ui.theme.TealTint
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.ui.theme.WarningAmber
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun categoryIcon(category: ComplaintCategory): ImageVector = when (category) {
    ComplaintCategory.ROADS -> Icons.Default.Construction
    ComplaintCategory.SANITATION -> Icons.Default.Delete
    ComplaintCategory.WATER_DRAINAGE -> Icons.Default.WaterDrop
    ComplaintCategory.ELECTRICITY -> Icons.Default.Lightbulb
    ComplaintCategory.PUBLIC_SPACES -> Icons.Default.Park
    ComplaintCategory.OTHER -> Icons.Default.LocationOn
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CitizenTopBar(
    currentLanguage: AppLanguage,
    onLanguageChange: (AppLanguage) -> Unit,
    currentRole: UserRole,
    isAdminAuthorized: Boolean = false,
    onRoleChange: (UserRole) -> Unit,
    onOpenAbout: () -> Unit
) {
    var langMenuExpanded by remember { mutableStateOf(false) }

    TopAppBar(
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(PrimaryBlue),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.LocationCity,
                        contentDescription = "JanSetu Icon",
                        tint = Color.White,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    text = Localization.t("app_name", currentLanguage),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = DeepBlue
                )
            }
        },
        actions = {
            if (isAdminAuthorized || currentRole == UserRole.OFFICER) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SlateTint,
                    border = BorderStroke(1.dp, BorderLight),
                    modifier = Modifier
                        .padding(end = 4.dp)
                        .clickable {
                            onRoleChange(if (currentRole == UserRole.CITIZEN) UserRole.OFFICER else UserRole.CITIZEN)
                        }
                        .testTag("role_switcher_pill")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(PrimaryBlue)
                        )
                        Text(
                            text = if (currentRole == UserRole.CITIZEN) {
                                Localization.t("role_citizen", currentLanguage)
                            } else {
                                Localization.t("role_officer", currentLanguage)
                            },
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = DeepBlue
                        )
                    }
                }
            }

            IconButton(
                onClick = onOpenAbout,
                modifier = Modifier.testTag("topbar_about_button")
            ) {
                Icon(
                    imageVector = Icons.Default.Info,
                    contentDescription = Localization.t("nav_about", currentLanguage),
                    tint = TextSecondary,
                    modifier = Modifier.size(20.dp)
                )
            }

            Box {
                IconButton(
                    onClick = { langMenuExpanded = true },
                    modifier = Modifier.testTag("language_selector_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Language,
                        contentDescription = "Select Language",
                        tint = TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                }
                DropdownMenu(
                    expanded = langMenuExpanded,
                    onDismissRequest = { langMenuExpanded = false }
                ) {
                    AppLanguage.entries.forEach { lang ->
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = lang.label,
                                    fontWeight = if (lang == currentLanguage) FontWeight.Bold else FontWeight.Normal,
                                    color = if (lang == currentLanguage) PrimaryBlue else TextPrimary
                                )
                            },
                            onClick = {
                                onLanguageChange(lang)
                                langMenuExpanded = false
                            }
                        )
                    }
                }
            }
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = Color.White,
            titleContentColor = TextPrimary
        )
    )
}

@Composable
fun StatusBadge(status: ComplaintStatus, lang: String) {
    val (bgColor, textColor) = when (status) {
        ComplaintStatus.SUBMITTED -> Pair(BlueTint, PrimaryBlue)
        ComplaintStatus.UNDER_REVIEW -> Pair(Color(0xFFEEF2FF), Color(0xFF4338CA))
        ComplaintStatus.VERIFIED -> Pair(TealTint, TealAccent)
        ComplaintStatus.ASSIGNED -> Pair(AmberTint, WarningAmber)
        ComplaintStatus.IN_PROGRESS -> Pair(Color(0xFFE0F2FE), Color(0xFF0284C7))
        ComplaintStatus.RESOLVED -> Pair(GreenTint, SuccessGreen)
        ComplaintStatus.REJECTED -> Pair(RedTint, DangerRed)
    }

    Surface(
        color = bgColor,
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.padding(vertical = 2.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(5.dp)
                    .clip(CircleShape)
                    .background(textColor)
            )
            Text(
                text = status.getLocalizedName(lang),
                style = MaterialTheme.typography.labelSmall,
                color = textColor,
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.sp
            )
        }
    }
}

@Composable
fun PriorityBadge(priority: PriorityLevel, lang: String) {
    val (bgColor, textColor, hasIcon) = when (priority) {
        PriorityLevel.LOW -> Triple(SlateTint, TextSecondary, false)
        PriorityLevel.MEDIUM -> Triple(AmberTint, WarningAmber, false)
        PriorityLevel.HIGH -> Triple(RedTint, DangerRed, true)
        PriorityLevel.CRITICAL -> Triple(Color(0xFFFFE4E6), DangerRed, true)
    }

    Surface(
        color = bgColor,
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.padding(vertical = 2.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            if (hasIcon) {
                Icon(
                    imageVector = Icons.Default.LocalFireDepartment,
                    contentDescription = null,
                    tint = textColor,
                    modifier = Modifier.size(11.dp)
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(5.dp)
                        .clip(CircleShape)
                        .background(textColor)
                )
            }
            Text(
                text = priority.getLocalizedName(lang),
                style = MaterialTheme.typography.labelSmall,
                color = textColor,
                fontWeight = FontWeight.Bold,
                fontSize = 11.sp
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AiAnalysisCard(
    aiAnalysis: AiAnalysisResult,
    language: AppLanguage,
    onInspectDuplicate: ((String) -> Unit)? = null,
    onApplyCategory: ((ComplaintCategory) -> Unit)? = null,
    duplicateSuggestions: List<DuplicateSuggestion> = emptyList(),
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = BlueTint,
                    border = BorderStroke(1.dp, Color(0xFFD0E1FD))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = "AI",
                            tint = PrimaryBlue,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = if (aiAnalysis.isAiGenerated) "Gemini AI" else Localization.t("ai_fallback_tag", language),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryBlue,
                            fontSize = 11.sp
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = GreenTint
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CheckCircle,
                            contentDescription = null,
                            tint = SuccessGreen,
                            modifier = Modifier.size(12.dp)
                        )
                        Text(
                            text = Localization.t("ai_advisory_tag", language),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Medium,
                            color = SuccessGreen,
                            fontSize = 10.sp
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (aiAnalysis.possibleSafetyConcern) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = RedTint,
                    border = BorderStroke(1.dp, Color(0xFFFECACA)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 12.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Warning,
                            contentDescription = "Safety Alert",
                            tint = DangerRed,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = Localization.t("ai_safety_alert", language),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = DangerRed
                        )
                    }
                }
            }

            if (aiAnalysis.imageUnclear || aiAnalysis.uncertaintyNote.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AmberTint,
                    border = BorderStroke(1.dp, Color(0xFFFDE68A)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 12.dp)
                ) {
                    Text(
                        text = aiAnalysis.uncertaintyNote.ifBlank {
                            "Attached image is unclear — human reviewer should verify details."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF78350F),
                        fontSize = 11.sp,
                        modifier = Modifier.padding(10.dp)
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(BlueTint),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.LocationCity,
                            contentDescription = null,
                            tint = PrimaryBlue,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    Column {
                        Text(
                            text = Localization.t("ai_suggested_category", language),
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary
                        )
                        Text(
                            text = aiAnalysis.suggestedCategory,
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                    }
                }

                if (onApplyCategory != null && aiAnalysis.suggestedCategory.isNotBlank()) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = BlueTint,
                        modifier = Modifier.clickable {
                            onApplyCategory(ComplaintCategory.fromRaw(aiAnalysis.suggestedCategory))
                        }
                    ) {
                        Text(
                            text = "Apply",
                            style = MaterialTheme.typography.labelSmall,
                            color = PrimaryBlue,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(RedTint),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.LocalFireDepartment,
                        contentDescription = null,
                        tint = DangerRed,
                        modifier = Modifier.size(18.dp)
                    )
                }
                Column {
                    Text(
                        text = Localization.t("ai_suggested_priority", language),
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    Text(
                        text = aiAnalysis.suggestedPriority,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Bold,
                        color = DangerRed
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = "Summary",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = TextSecondary
            )
            Text(
                text = aiAnalysis.summary,
                style = MaterialTheme.typography.bodySmall,
                color = TextPrimary,
                modifier = Modifier.padding(top = 2.dp, bottom = 10.dp),
                lineHeight = 18.sp
            )

            if (aiAnalysis.detectedProblem.isNotBlank()) {
                Text(
                    text = "Detected Problem",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextSecondary
                )
                Text(
                    text = aiAnalysis.detectedProblem,
                    style = MaterialTheme.typography.bodySmall,
                    color = TextPrimary,
                    modifier = Modifier.padding(top = 2.dp, bottom = 8.dp)
                )
            }

            Text(
                text = Localization.t("ai_suggested_dept", language),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = TextSecondary
            )
            Text(
                text = aiAnalysis.suggestedDepartment,
                style = MaterialTheme.typography.bodySmall,
                color = DeepBlue,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(top = 2.dp, bottom = 8.dp)
            )

            Text(
                text = "${Localization.t("ai_reasoning", language)}: ${aiAnalysis.priorityReason}",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary,
                fontSize = 11.sp,
                lineHeight = 16.sp
            )

            if (aiAnalysis.safetyImplications.isNotBlank()) {
                Text(
                    text = "Safety Implications: ${aiAnalysis.safetyImplications}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                    fontSize = 11.sp,
                    lineHeight = 16.sp,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }

            if (aiAnalysis.missingInformation.isNotEmpty()) {
                Text(
                    text = "${Localization.t("ai_missing_info", language)}: ${aiAnalysis.missingInformation.joinToString(", ")}",
                    style = MaterialTheme.typography.bodySmall,
                    color = WarningAmber,
                    fontSize = 11.sp,
                    modifier = Modifier.padding(top = 6.dp)
                )
            }

            if (duplicateSuggestions.isNotEmpty()) {
                val firstDup = duplicateSuggestions.first()
                Spacer(modifier = Modifier.height(12.dp))
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = BlueTint,
                    border = BorderStroke(1.dp, Color(0xFFD0E1FD)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onInspectDuplicate?.invoke(firstDup.existingComplaintId) }
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.ContentCopy,
                                contentDescription = null,
                                tint = PrimaryBlue,
                                modifier = Modifier.size(18.dp)
                            )
                            Column {
                                Text(
                                    text = Localization.t("duplicate_alert_title", language),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = DeepBlue
                                )
                                Text(
                                    text = "${duplicateSuggestions.size} similar report(s) found (${firstDup.existingComplaintId})",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = PrimaryBlue
                                )
                            }
                        }
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowForwardIos,
                            contentDescription = null,
                            tint = PrimaryBlue,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun DuplicateAlertCard(
    duplicates: List<DuplicateSuggestion>,
    language: AppLanguage,
    onInspect: (String) -> Unit
) {
    if (duplicates.isEmpty()) return

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = AmberTint),
        border = BorderStroke(1.dp, Color(0xFFFDE68A)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.ContentCopy,
                    contentDescription = "Duplicate Alert",
                    tint = WarningAmber,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = Localization.t("duplicate_alert_title", language),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF78350F)
                )
            }
            Text(
                text = Localization.t("duplicate_alert_msg", language),
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFF92400E),
                modifier = Modifier.padding(top = 2.dp, bottom = 8.dp)
            )

            duplicates.forEach { dup ->
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = CardBg,
                    border = BorderStroke(1.dp, BorderLight),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = dup.existingComplaintId,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = PrimaryBlue
                                )
                                StatusBadge(dup.status, language.code)
                            }
                            Text(
                                text = dup.existingTitle,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = dup.similarityReason,
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        OutlinedButton(
                            onClick = { onInspect(dup.existingComplaintId) },
                            modifier = Modifier.padding(start = 6.dp),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(text = Localization.t("btn_inspect_duplicate", language), fontSize = 11.sp)
                        }
                    }
                }
            }
        }
    }
}

/**
 * Full 6-stage civic lifecycle timeline with explicit REJECTED branch support.
 */
@Composable
fun TimelineView(
    events: List<TimelineEvent>,
    currentStatus: ComplaintStatus = ComplaintStatus.SUBMITTED,
    language: AppLanguage,
    modifier: Modifier = Modifier
) {
    val dateFormat = remember { SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()) }

    val activeStages = listOf(
        ComplaintStatus.SUBMITTED,
        ComplaintStatus.UNDER_REVIEW,
        ComplaintStatus.VERIFIED,
        ComplaintStatus.ASSIGNED,
        ComplaintStatus.IN_PROGRESS,
        ComplaintStatus.RESOLVED
    )

    val isRejected = currentStatus == ComplaintStatus.REJECTED
    val currentStageIndex = if (isRejected) {
        events.mapNotNull { activeStages.indexOf(it.status).takeIf { idx -> idx >= 0 } }.maxOrNull() ?: 0
    } else {
        activeStages.indexOf(currentStatus).coerceAtLeast(0)
    }

    Column(modifier = modifier.fillMaxWidth()) {
        val displayedStages = if (isRejected) {
            activeStages.take(currentStageIndex + 1) + ComplaintStatus.REJECTED
        } else {
            activeStages
        }

        displayedStages.forEachIndexed { index, stage ->
            val isRejectedNode = stage == ComplaintStatus.REJECTED
            val isCompleted = isRejectedNode || index <= currentStageIndex
            val isCurrent = (isRejected && isRejectedNode) || (!isRejected && index == currentStageIndex)
            val isUpcoming = !isRejected && index > currentStageIndex

            val matchingEvent = events.lastOrNull { it.status == stage }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Top
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.width(36.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(
                                when {
                                    isRejectedNode -> RedTint
                                    isCompleted && stage == ComplaintStatus.RESOLVED -> GreenTint
                                    isCompleted && stage == ComplaintStatus.ASSIGNED -> TealTint
                                    isCompleted -> BlueTint
                                    else -> SlateTint
                                }
                            )
                            .border(
                                width = if (isCompleted) 1.5.dp else 1.dp,
                                color = when {
                                    isRejectedNode -> DangerRed
                                    isCompleted && stage == ComplaintStatus.RESOLVED -> SuccessGreen
                                    isCompleted && stage == ComplaintStatus.ASSIGNED -> TealAccent
                                    isCompleted -> PrimaryBlue
                                    else -> BorderLight
                                },
                                shape = CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = when {
                                isRejectedNode -> Icons.Default.Cancel
                                isCompleted -> Icons.Default.Check
                                else -> Icons.Default.RadioButtonUnchecked
                            },
                            contentDescription = null,
                            tint = when {
                                isRejectedNode -> DangerRed
                                isCompleted && stage == ComplaintStatus.RESOLVED -> SuccessGreen
                                isCompleted && stage == ComplaintStatus.ASSIGNED -> TealAccent
                                isCompleted -> PrimaryBlue
                                else -> TextSecondary
                            },
                            modifier = Modifier.size(14.dp)
                        )
                    }

                    if (index < displayedStages.size - 1) {
                        Box(
                            modifier = Modifier
                                .width(2.dp)
                                .height(42.dp)
                                .background(
                                    if (index < currentStageIndex || (isRejected && index == currentStageIndex)) {
                                        if (isRejected && index == currentStageIndex) DangerRed else PrimaryBlue
                                    } else BorderLight
                                )
                        )
                    }
                }

                Column(
                    modifier = Modifier
                        .padding(start = 12.dp, bottom = 16.dp)
                        .weight(1f)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = stage.getLocalizedName(language.code),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = if (isCurrent) FontWeight.Bold else FontWeight.SemiBold,
                            color = when {
                                isRejectedNode -> DangerRed
                                isUpcoming -> TextSecondary
                                else -> TextPrimary
                            }
                        )

                        if (matchingEvent != null) {
                            Text(
                                text = dateFormat.format(Date(matchingEvent.timestamp)),
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary,
                                fontSize = 11.sp
                            )
                        } else if (isUpcoming) {
                            Text(
                                text = "—",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                    }

                    if (matchingEvent != null) {
                        Text(
                            text = matchingEvent.note,
                            style = MaterialTheme.typography.bodySmall,
                            color = if (isRejectedNode) DangerRed else TextSecondary,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                    } else if (isCurrent && !isRejectedNode) {
                        Text(
                            text = "Active stage in municipal review workflow.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                    }
                }
            }
        }
    }
}
