package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.PriorityHigh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.IssueClusterEngine
import com.example.data.JanSetuRepository
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.example.model.PriorityLevel
import com.example.ui.theme.AmberTint
import com.example.ui.theme.BlueTint
import com.example.ui.theme.BorderLight
import com.example.ui.theme.CardBg
import com.example.ui.theme.DangerRed
import com.example.ui.theme.GreenTint
import com.example.ui.theme.Neutral100
import com.example.ui.theme.Neutral500
import com.example.ui.theme.Neutral700
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.RedTint
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TealAccent
import com.example.ui.theme.TealTint
import com.example.ui.theme.WarningAmber
import java.util.Locale

@Composable
fun AnalyticsScreen(
    language: AppLanguage
) {
    val complaints by JanSetuRepository.complaints.collectAsState()
    val clusters by JanSetuRepository.clusters.collectAsState()

    val snapshot = remember(complaints, clusters) {
        IssueClusterEngine.computeAnalytics(complaints, clusters.size)
    }
    val totalCount = snapshot.totalComplaints

    val categoryCounts = remember(complaints, totalCount) {
        ComplaintCategory.entries.map { cat ->
            val count = complaints.count { it.category == cat }
            val fraction = if (totalCount == 0) 0f else count.toFloat() / totalCount
            Triple(cat, count, fraction)
        }
    }

    val statusCounts = remember(complaints, totalCount) {
        ComplaintStatus.entries.map { st ->
            val count = complaints.count { it.status == st }
            val fraction = if (totalCount == 0) 0f else count.toFloat() / totalCount
            Triple(st, count, fraction)
        }
    }

    val priorityCounts = remember(complaints, totalCount) {
        PriorityLevel.entries.map { pr ->
            val count = complaints.count { it.effectivePriority == pr }
            val fraction = if (totalCount == 0) 0f else count.toFloat() / totalCount
            Triple(pr, count, fraction)
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("analytics_screen"),
        contentPadding = PaddingValues(16.dp, 16.dp, 16.dp, 88.dp)
    ) {
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Analytics,
                    contentDescription = null,
                    tint = TealAccent,
                    modifier = Modifier.size(28.dp)
                )
                Text(
                    text = Localization.t("analytics_title", language),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }

            Surface(
                shape = RoundedCornerShape(10.dp),
                color = Neutral100,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 10.dp)
            ) {
                Row(
                    modifier = Modifier.padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(Icons.Default.Info, contentDescription = null, tint = Neutral500, modifier = Modifier.size(16.dp))
                    Text(
                        text = String.format(Localization.t("analytics_sample_notice", language), totalCount),
                        style = MaterialTheme.typography.bodySmall,
                        color = Neutral700,
                        fontSize = 12.sp
                    )
                }
            }
        }

        // Top Impact Metric Cards (Row 1)
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricCard(
                    modifier = Modifier.weight(1f),
                    title = Localization.t("stat_resolution_rate", language),
                    value = "${snapshot.resolutionRatePct}%",
                    subtitle = "${snapshot.resolvedCount} of $totalCount fixed",
                    icon = Icons.Default.CheckCircle,
                    color = SuccessGreen,
                    bgColor = GreenTint
                )
                MetricCard(
                    modifier = Modifier.weight(1f),
                    title = Localization.t("stat_high_priority_pct", language),
                    value = "${snapshot.highCriticalPct}%",
                    subtitle = "${snapshot.highCriticalCount} urgent issues",
                    icon = Icons.Default.PriorityHigh,
                    color = DangerRed,
                    bgColor = RedTint
                )
            }
        }

        // Top Impact Metric Cards (Row 2: Clusters & Avg Resolution Time)
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricCard(
                    modifier = Modifier.weight(1f),
                    title = Localization.t("stat_duplicates_reviewed", language),
                    value = snapshot.clusterCount.toString(),
                    subtitle = "${snapshot.duplicateLinkedCount} linked reports",
                    icon = Icons.Default.ContentCopy,
                    color = PrimaryBlue,
                    bgColor = BlueTint
                )
                MetricCard(
                    modifier = Modifier.weight(1f),
                    title = "Avg Resolution Time",
                    value = snapshot.avgResolutionHours?.let {
                        String.format(Locale.US, "%.1fh", it)
                    } ?: "—",
                    subtitle = if (snapshot.resolvedCount > 0) {
                        "Across ${snapshot.resolvedCount} resolved"
                    } else {
                        "No resolved issues yet"
                    },
                    icon = Icons.Default.Schedule,
                    color = WarningAmber,
                    bgColor = AmberTint
                )
            }

            Spacer(modifier = Modifier.height(10.dp))
        }

        // Category Breakdown Card
        item {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = Localization.t("category_distribution", language),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(14.dp))

                    categoryCounts.forEach { (category, count, fraction) ->
                        Column(modifier = Modifier.padding(vertical = 6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = category.getLocalizedName(language.code),
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Neutral700
                                )
                                Text(
                                    text = "$count (${(fraction * 100).toInt()}%)",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Neutral500
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            LinearProgressIndicator(
                                progress = { fraction },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = TealAccent,
                                trackColor = Neutral100
                            )
                        }
                    }
                }
            }
        }

        // Status Breakdown Card (all 7 statuses)
        item {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = Localization.t("status_distribution", language),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(14.dp))

                    statusCounts.forEach { (status, count, fraction) ->
                        val barColor = when (status) {
                            ComplaintStatus.SUBMITTED -> PrimaryBlue
                            ComplaintStatus.UNDER_REVIEW -> Color(0xFF4338CA)
                            ComplaintStatus.VERIFIED -> TealAccent
                            ComplaintStatus.ASSIGNED -> WarningAmber
                            ComplaintStatus.IN_PROGRESS -> Color(0xFF0284C7)
                            ComplaintStatus.RESOLVED -> SuccessGreen
                            ComplaintStatus.REJECTED -> DangerRed
                        }
                        Column(modifier = Modifier.padding(vertical = 6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = status.getLocalizedName(language.code),
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Neutral700
                                )
                                Text(
                                    text = "$count (${(fraction * 100).toInt()}%)",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Neutral500
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            LinearProgressIndicator(
                                progress = { fraction },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = barColor,
                                trackColor = Neutral100
                            )
                        }
                    }
                }
            }
        }

        // Priority Distribution Card
        item {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = Localization.t("priority_distribution", language),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(14.dp))

                    priorityCounts.forEach { (priority, count, fraction) ->
                        val color = when (priority) {
                            PriorityLevel.CRITICAL -> DangerRed
                            PriorityLevel.HIGH -> WarningAmber
                            PriorityLevel.MEDIUM -> Color(0xFFEAB308)
                            PriorityLevel.LOW -> Neutral500
                        }
                        Column(modifier = Modifier.padding(vertical = 6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = priority.getLocalizedName(language.code),
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Neutral700
                                )
                                Text(
                                    text = "$count (${(fraction * 100).toInt()}%)",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Neutral500
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            LinearProgressIndicator(
                                progress = { fraction },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = color,
                                trackColor = Neutral100
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricCard(
    modifier: Modifier = Modifier,
    title: String,
    value: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    color: Color,
    bgColor: Color
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(bgColor),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(20.dp))
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.ExtraBold,
                color = color
            )
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = Neutral500,
                fontSize = 11.sp
            )
        }
    }
}
