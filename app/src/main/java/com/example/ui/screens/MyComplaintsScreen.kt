package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForwardIos
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.example.data.IssueClusterEngine
import com.example.data.JanSetuRepository
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.Complaint
import com.example.model.ComplaintCategory
import com.example.model.ComplaintStatus
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.example.ui.components.CivicIssueMapView
import com.example.ui.components.JanSetuSearchField
import com.example.ui.components.PriorityBadge
import com.example.ui.components.StatusBadge
import com.example.ui.components.categoryIcon
import com.example.ui.theme.BlueTint
import com.example.ui.theme.BorderLight
import com.example.ui.theme.CardBg
import com.example.ui.theme.DeepBlue
import com.example.ui.theme.MainBg
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.SlateTint
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@SuppressLint("MissingPermission")
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyComplaintsScreen(
    language: AppLanguage,
    initialCategoryFilter: ComplaintCategory? = null,
    onComplaintClick: (String) -> Unit,
    onNavigateReport: () -> Unit
) {
    val context = LocalContext.current
    val allComplaints by JanSetuRepository.complaints.collectAsState()
    val clusters by JanSetuRepository.clusters.collectAsState()

    var searchQuery by remember { mutableStateOf("") }
    var selectedCategoryFilter by remember(initialCategoryFilter) { mutableStateOf<ComplaintCategory?>(initialCategoryFilter) }
    var selectedStatusFilter by remember { mutableStateOf<ComplaintStatus?>(null) }
    var showCategoryRow by remember { mutableStateOf(initialCategoryFilter != null) }
    var showMapView by remember { mutableStateOf(false) }
    var sortByNearby by remember { mutableStateOf(false) }
    var userLat by remember { mutableStateOf<Double?>(null) }
    var userLng by remember { mutableStateOf<Double?>(null) }

    fun fetchNearbyCoordinates() {
        try {
            val fusedClient = LocationServices.getFusedLocationProviderClient(context)
            fusedClient.getCurrentLocation(Priority.PRIORITY_BALANCED_POWER_ACCURACY, null)
                .addOnSuccessListener { loc ->
                    if (loc != null) {
                        userLat = loc.latitude
                        userLng = loc.longitude
                        sortByNearby = true
                    } else {
                        fusedClient.lastLocation.addOnSuccessListener { lastLoc ->
                            if (lastLoc != null) {
                                userLat = lastLoc.latitude
                                userLng = lastLoc.longitude
                                sortByNearby = true
                            } else {
                                sortByNearby = false
                                Toast.makeText(context, "GPS coordinates unavailable right now.", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }
                .addOnFailureListener {
                    sortByNearby = false
                    Toast.makeText(context, "Unable to read GPS location.", Toast.LENGTH_SHORT).show()
                }
        } catch (_: Exception) {
            sortByNearby = false
        }
    }

    val nearbyPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        val granted = perms[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            perms[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            fetchNearbyCoordinates()
        } else {
            sortByNearby = false
            Toast.makeText(context, "Location permission required to sort nearby issues.", Toast.LENGTH_SHORT).show()
        }
    }

    val dateFormat = remember { SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()) }

    val totalCount = allComplaints.size
    val submittedCount = allComplaints.count { it.status == ComplaintStatus.SUBMITTED }
    val activeCount = allComplaints.count {
        it.status == ComplaintStatus.UNDER_REVIEW ||
            it.status == ComplaintStatus.VERIFIED ||
            it.status == ComplaintStatus.ASSIGNED ||
            it.status == ComplaintStatus.IN_PROGRESS
    }
    val resolvedCount = allComplaints.count { it.status == ComplaintStatus.RESOLVED }
    val rejectedCount = allComplaints.count { it.status == ComplaintStatus.REJECTED }

    val filteredComplaints = remember(allComplaints, searchQuery, selectedCategoryFilter, selectedStatusFilter, sortByNearby, userLat, userLng) {
        val base = allComplaints.filter { complaint ->
            val matchesQuery = searchQuery.isBlank() ||
                complaint.id.contains(searchQuery, ignoreCase = true) ||
                complaint.title.contains(searchQuery, ignoreCase = true) ||
                complaint.locality.contains(searchQuery, ignoreCase = true) ||
                complaint.subcategory.contains(searchQuery, ignoreCase = true)

            val matchesCategory = selectedCategoryFilter == null || complaint.category == selectedCategoryFilter
            val matchesStatus = when (selectedStatusFilter) {
                null -> true
                ComplaintStatus.IN_PROGRESS -> complaint.status in setOf(
                    ComplaintStatus.UNDER_REVIEW,
                    ComplaintStatus.VERIFIED,
                    ComplaintStatus.ASSIGNED,
                    ComplaintStatus.IN_PROGRESS
                )
                else -> complaint.status == selectedStatusFilter
            }

            matchesQuery && matchesCategory && matchesStatus
        }
        val lat = userLat
        val lng = userLng
        if (sortByNearby && lat != null && lng != null) {
            base.sortedBy { comp ->
                val cLat = comp.latitude
                val cLng = comp.longitude
                if (cLat != null && cLng != null) {
                    IssueClusterEngine.haversineDistanceMeters(lat, lng, cLat, cLng)
                } else {
                    Double.MAX_VALUE
                }
            }
        } else {
            base
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MainBg)
            .testTag("my_complaints_screen")
    ) {
        TopAppBar(
            title = {
                Text(
                    text = Localization.t("my_complaints_title", language),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            },
            actions = {
                IconButton(
                    onClick = {
                        if (sortByNearby) {
                            sortByNearby = false
                        } else if (userLat != null && userLng != null) {
                            sortByNearby = true
                        } else {
                            nearbyPermissionLauncher.launch(
                                arrayOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION
                                )
                            )
                        }
                    },
                    modifier = Modifier.testTag("btn_filter_nearby")
                ) {
                    Icon(
                        imageVector = Icons.Default.MyLocation,
                        contentDescription = Localization.t("nearby_only", language),
                        tint = if (sortByNearby) PrimaryBlue else TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                }
                IconButton(onClick = { showMapView = !showMapView }) {
                    Icon(
                        imageVector = Icons.Default.Map,
                        contentDescription = "Toggle Map View",
                        tint = if (showMapView) PrimaryBlue else TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                }
                IconButton(onClick = { showCategoryRow = !showCategoryRow }) {
                    Icon(
                        imageVector = Icons.Default.Tune,
                        contentDescription = "Toggle Category Filters",
                        tint = if (showCategoryRow || selectedCategoryFilter != null) PrimaryBlue else TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            },
            colors = TopAppBarDefaults.topAppBarColors(
                containerColor = Color.White
            )
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color.White)
                .padding(horizontal = 16.dp, vertical = 8.dp)
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FilterChip(
                selected = selectedStatusFilter == null,
                onClick = { selectedStatusFilter = null },
                label = { Text("All ($totalCount)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = PrimaryBlue,
                    selectedLabelColor = Color.White,
                    containerColor = SlateTint,
                    labelColor = TextPrimary
                ),
                shape = RoundedCornerShape(12.dp)
            )

            FilterChip(
                selected = selectedStatusFilter == ComplaintStatus.SUBMITTED,
                onClick = {
                    selectedStatusFilter = if (selectedStatusFilter == ComplaintStatus.SUBMITTED) null else ComplaintStatus.SUBMITTED
                },
                label = { Text("${ComplaintStatus.SUBMITTED.getLocalizedName(language.code)} ($submittedCount)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = PrimaryBlue,
                    selectedLabelColor = Color.White,
                    containerColor = SlateTint,
                    labelColor = TextPrimary
                ),
                shape = RoundedCornerShape(12.dp)
            )

            FilterChip(
                selected = selectedStatusFilter == ComplaintStatus.IN_PROGRESS,
                onClick = {
                    selectedStatusFilter = if (selectedStatusFilter == ComplaintStatus.IN_PROGRESS) null else ComplaintStatus.IN_PROGRESS
                },
                label = { Text("${ComplaintStatus.IN_PROGRESS.getLocalizedName(language.code)} ($activeCount)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = PrimaryBlue,
                    selectedLabelColor = Color.White,
                    containerColor = SlateTint,
                    labelColor = TextPrimary
                ),
                shape = RoundedCornerShape(12.dp)
            )

            FilterChip(
                selected = selectedStatusFilter == ComplaintStatus.RESOLVED,
                onClick = {
                    selectedStatusFilter = if (selectedStatusFilter == ComplaintStatus.RESOLVED) null else ComplaintStatus.RESOLVED
                },
                label = { Text("${ComplaintStatus.RESOLVED.getLocalizedName(language.code)} ($resolvedCount)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = PrimaryBlue,
                    selectedLabelColor = Color.White,
                    containerColor = SlateTint,
                    labelColor = TextPrimary
                ),
                shape = RoundedCornerShape(12.dp)
            )

            if (rejectedCount > 0) {
                FilterChip(
                    selected = selectedStatusFilter == ComplaintStatus.REJECTED,
                    onClick = {
                        selectedStatusFilter = if (selectedStatusFilter == ComplaintStatus.REJECTED) null else ComplaintStatus.REJECTED
                    },
                    label = { Text("${ComplaintStatus.REJECTED.getLocalizedName(language.code)} ($rejectedCount)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = PrimaryBlue,
                        selectedLabelColor = Color.White,
                        containerColor = SlateTint,
                        labelColor = TextPrimary
                    ),
                    shape = RoundedCornerShape(12.dp)
                )
            }
        }

        AnimatedVisibility(visible = showCategoryRow) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White)
                    .padding(horizontal = 16.dp, vertical = 4.dp)
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = selectedCategoryFilter == null,
                    onClick = { selectedCategoryFilter = null },
                    label = { Text(Localization.t("all_categories", language), fontSize = 11.sp) },
                    shape = RoundedCornerShape(10.dp)
                )
                ComplaintCategory.entries.forEach { cat ->
                    FilterChip(
                        selected = selectedCategoryFilter == cat,
                        onClick = {
                            selectedCategoryFilter = if (selectedCategoryFilter == cat) null else cat
                        },
                        label = { Text(cat.getLocalizedName(language.code), fontSize = 11.sp) },
                        shape = RoundedCornerShape(10.dp)
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp)
        ) {
            JanSetuSearchField(
                query = searchQuery,
                onQueryChange = { searchQuery = it },
                placeholderText = Localization.t("search_hint", language),
                testTag = "search_complaints_input"
            )
        }

        AnimatedVisibility(visible = showMapView) {
            Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)) {
                CivicIssueMapView(
                    complaints = filteredComplaints,
                    clusters = clusters,
                    selectedCategoryFilter = selectedCategoryFilter,
                    onSelectComplaint = onComplaintClick
                )
            }
        }

        if (filteredComplaints.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(32.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = Localization.t("empty_complaints", language),
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(
                        onClick = onNavigateReport,
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.size(6.dp))
                        Text(Localization.t("btn_submit_first", language))
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(top = 4.dp, bottom = 88.dp)
            ) {
                items(filteredComplaints, key = { it.docId.ifBlank { it.id } }) { comp ->
                    val distMeters = remember(comp.latitude, comp.longitude, userLat, userLng, sortByNearby) {
                        val uLat = userLat
                        val uLng = userLng
                        val cLat = comp.latitude
                        val cLng = comp.longitude
                        if (sortByNearby && uLat != null && uLng != null && cLat != null && cLng != null) {
                            IssueClusterEngine.haversineDistanceMeters(uLat, uLng, cLat, cLng)
                        } else null
                    }
                    CitizenComplaintDetailedCard(
                        complaint = comp,
                        language = language,
                        dateFormat = dateFormat,
                        distanceMeters = distMeters,
                        onClick = { onComplaintClick(comp.id) }
                    )
                }
            }
        }
    }
}

@Composable
fun CitizenComplaintDetailedCard(
    complaint: Complaint,
    language: AppLanguage,
    dateFormat: SimpleDateFormat,
    distanceMeters: Double? = null,
    onClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp)
            .clickable(onClick = onClick)
            .testTag("complaint_card_${complaint.id}"),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = CardBg),
        border = BorderStroke(1.dp, BorderLight),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            val previewPhoto = complaint.allPhotoUris.firstOrNull()
            if (!previewPhoto.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .size(60.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(BlueTint),
                    contentAlignment = Alignment.Center
                ) {
                    SubcomposeAsyncImage(
                        model = previewPhoto,
                        contentDescription = "Photo thumbnail",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                        error = {
                            Icon(
                                imageVector = categoryIcon(complaint.category),
                                contentDescription = null,
                                tint = PrimaryBlue,
                                modifier = Modifier.size(26.dp)
                            )
                        }
                    )
                }
            } else {
                Box(
                    modifier = Modifier
                        .size(60.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(BlueTint),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = categoryIcon(complaint.category),
                        contentDescription = null,
                        tint = PrimaryBlue,
                        modifier = Modifier.size(26.dp)
                    )
                }
            }

            Column(modifier = Modifier.weight(1f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = complaint.id,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = DeepBlue
                    )
                    PriorityBadge(complaint.effectivePriority, language.code)
                }

                Text(
                    text = complaint.title,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(vertical = 2.dp)
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.LocationCity,
                        contentDescription = null,
                        tint = TextSecondary,
                        modifier = Modifier.size(13.dp)
                    )
                    Text(
                        text = buildString {
                            append(complaint.category.getLocalizedName(language.code))
                            if (complaint.subcategory.isNotBlank()) append(" • ${complaint.subcategory}")
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary,
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (distanceMeters != null) {
                    val distLabel = if (distanceMeters < 1000.0) {
                        String.format(Locale.getDefault(), Localization.t("distance_meters", language), distanceMeters.toInt())
                    } else {
                        String.format(Locale.getDefault(), Localization.t("distance_km", language), distanceMeters / 1000.0)
                    }
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = BlueTint,
                        modifier = Modifier.padding(top = 4.dp)
                    ) {
                        Text(
                            text = distLabel,
                            style = MaterialTheme.typography.labelSmall,
                            color = PrimaryBlue,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 10.sp,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusBadge(complaint.status, language.code)
                    Text(
                        text = dateFormat.format(Date(complaint.createdAt)),
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary,
                        fontSize = 11.sp
                    )
                }
            }

            Icon(
                imageVector = Icons.AutoMirrored.Filled.ArrowForwardIos,
                contentDescription = null,
                tint = BorderLight,
                modifier = Modifier.size(14.dp)
            )
        }
    }
}
