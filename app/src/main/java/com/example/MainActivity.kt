package com.example

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.FormatListBulleted
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.automirrored.outlined.FormatListBulleted
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LocationCity
import androidx.compose.material.icons.filled.NearMe
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.AddCircle
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.NearMe
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import com.example.auth.JanSetuAuthManager
import com.example.data.JanSetuRepository
import com.example.localization.AppLanguage
import com.example.localization.Localization
import com.example.model.ComplaintCategory
import com.example.model.UserRole
import com.example.ui.components.CitizenTopBar
import com.example.ui.screens.AboutScreen
import com.example.ui.screens.ComplaintDetailScreen
import com.example.ui.screens.HomeScreen
import com.example.ui.screens.MyComplaintsScreen
import com.example.ui.screens.OfficerDashboardScreen
import com.example.ui.screens.SettingsScreen
import com.example.ui.screens.SubmitComplaintScreen
import com.example.ui.screens.TrackComplaintScreen
import com.example.ui.theme.BlueTint
import com.example.ui.theme.BorderLight
import com.example.ui.theme.CardBg
import com.example.ui.theme.DeepBlue
import com.example.ui.theme.JanSetuTheme
import com.example.ui.theme.MainBg
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.RedTint
import com.example.ui.theme.SlateTint
import com.example.ui.theme.TealAccent
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.ui.theme.DangerRed
import com.google.firebase.FirebaseApp
import kotlinx.coroutines.launch

private const val TAG = "AppCheckInit"

fun configureAppCheck(context: Context, intent: Intent?) {
    try {
        if (FirebaseApp.getApps(context).isEmpty()) {
            FirebaseApp.initializeApp(context)
        }
        installVariantAppCheckProvider(context, intent)
    } catch (e: Exception) {
        Log.e(TAG, "Failed to initialize Firebase App Check", e)
    }
}

sealed interface Screen {
    data object Home : Screen
    data class Report(val category: ComplaintCategory? = null) : Screen
    data class MyComplaints(val category: ComplaintCategory? = null) : Screen
    data class Track(val complaintId: String? = null) : Screen
    data object Officer : Screen
    data class Detail(val complaintId: String) : Screen
    data object About : Screen
    data object Settings : Screen
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureAppCheck(this, intent)
        enableEdgeToEdge()

        setContent {
            JanSetuTheme {
                JanSetuMainApp()
            }
        }
    }
}

@Composable
fun JanSetuMainApp() {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }

    var language by remember { mutableStateOf(AppLanguage.ENGLISH) }
    var isAttemptingAutoSignIn by remember { mutableStateOf(true) }
    var isSigningIn by remember { mutableStateOf(false) }
    var authError by remember { mutableStateOf<String?>(null) }

    val firebaseUser by JanSetuAuthManager.authStateFlow()
        .collectAsState(initial = JanSetuAuthManager.getFirebaseUser())

    LaunchedEffect(Unit) {
        JanSetuRepository.initFirestore(context)
        JanSetuAuthManager.attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            scope = coroutineScope,
            onAuthSuccess = {
                isAttemptingAutoSignIn = false
                authError = null
            },
            onUnauthenticated = {
                isAttemptingAutoSignIn = false
            }
        )
    }

    val currentFirebaseUser = firebaseUser
    if (currentFirebaseUser == null) {
        JanSetuAuthScreen(
            language = language,
            onLanguageChange = { language = it },
            isLoading = isAttemptingAutoSignIn || isSigningIn,
            errorMessage = authError,
            onSignInClick = {
                authError = null
                isSigningIn = true
                JanSetuAuthManager.onGoogleSignInClicked(
                    context = context,
                    credentialManager = credentialManager,
                    scope = coroutineScope,
                    onAuthSuccess = {
                        isSigningIn = false
                        authError = null
                    },
                    onAuthError = { msg ->
                        isSigningIn = false
                        authError = msg
                    },
                    onAuthCancelled = {
                        isSigningIn = false
                    }
                )
            }
        )
        return
    }

    key(currentFirebaseUser.uid) {
        val authUser by JanSetuAuthManager.currentUserState.collectAsState()
        val snackbarHostState = remember { SnackbarHostState() }
        var userRole by remember { mutableStateOf(UserRole.CITIZEN) }

        LaunchedEffect(currentFirebaseUser.uid) {
            val db = JanSetuRepository.initFirestore(context)
            JanSetuAuthManager.syncAuthenticatedUserProfile(
                db = db,
                firebaseUser = currentFirebaseUser,
                preferredLanguage = language.code
            ).onSuccess { synced ->
                AppLanguage.entries.firstOrNull { it.code == synced.preferredLanguage }?.let {
                    language = it
                }
                JanSetuRepository.startAuthenticatedSync(synced.uid, synced.isAdmin)
            }.onFailure {
                val fallback = JanSetuAuthManager.getCurrentUser()
                JanSetuRepository.startAuthenticatedSync(
                    uid = currentFirebaseUser.uid,
                    isAdmin = fallback?.isAdmin == true
                )
            }
        }

        val citizenBackStack = remember { mutableStateListOf<Screen>(Screen.Home) }
        val officerBackStack = remember { mutableStateListOf<Screen>(Screen.Officer) }

        val currentScreen = if (userRole == UserRole.CITIZEN) {
            citizenBackStack.lastOrNull() ?: Screen.Home
        } else {
            officerBackStack.lastOrNull() ?: Screen.Officer
        }

        fun updateLanguage(newLang: AppLanguage) {
            language = newLang
            coroutineScope.launch {
                val db = JanSetuRepository.initFirestore(context)
                JanSetuAuthManager.updatePreferredLanguage(db, newLang.code)
            }
        }

        fun navigateTo(screen: Screen) {
            if (userRole == UserRole.CITIZEN) {
                if (citizenBackStack.lastOrNull() != screen) {
                    citizenBackStack.add(screen)
                }
            } else {
                if (officerBackStack.lastOrNull() != screen) {
                    officerBackStack.add(screen)
                }
            }
        }

        fun navigateBack() {
            if (userRole == UserRole.CITIZEN) {
                if (citizenBackStack.size > 1) {
                    citizenBackStack.removeAt(citizenBackStack.size - 1)
                }
            } else {
                if (officerBackStack.size > 1) {
                    officerBackStack.removeAt(officerBackStack.size - 1)
                }
            }
        }

        fun switchRole(newRole: UserRole) {
            if (newRole == UserRole.OFFICER) {
                if (authUser?.isAdmin != true) {
                    coroutineScope.launch {
                        snackbarHostState.showSnackbar(
                            "Administrator authorization is required for Officer Control Centre."
                        )
                    }
                    return
                }
                JanSetuAuthManager.switchActiveRole(UserRole.OFFICER)
                userRole = UserRole.OFFICER
                officerBackStack.clear()
                officerBackStack.add(Screen.Officer)
            } else {
                JanSetuAuthManager.switchActiveRole(UserRole.CITIZEN)
                userRole = UserRole.CITIZEN
                citizenBackStack.clear()
                citizenBackStack.add(Screen.Home)
            }
        }

        fun performSignOut() {
            JanSetuAuthManager.signOut(
                credentialManager = credentialManager,
                scope = coroutineScope,
                onCleanupBeforeSignOut = {
                    JanSetuRepository.stopSync()
                }
            )
        }

        val canGoBack = if (userRole == UserRole.CITIZEN) citizenBackStack.size > 1 else officerBackStack.size > 1
        BackHandler(enabled = canGoBack) {
            navigateBack()
        }

        if (userRole == UserRole.OFFICER) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MainBg)
                    .testTag("officer_operations_root")
            ) {
                AnimatedContent(
                    targetState = currentScreen,
                    transitionSpec = { fadeIn() togetherWith fadeOut() },
                    label = "OfficerScreenTransition"
                ) { screen ->
                    when (screen) {
                        is Screen.Officer -> OfficerDashboardScreen(
                            language = language,
                            onLanguageChange = { updateLanguage(it) },
                            onNavigateDetail = { id -> navigateTo(Screen.Detail(id)) },
                            onSwitchToCitizen = { switchRole(UserRole.CITIZEN) },
                            onSignOut = { performSignOut() }
                        )

                        is Screen.Detail -> ComplaintDetailScreen(
                            complaintId = screen.complaintId,
                            language = language,
                            currentRole = UserRole.OFFICER,
                            onNavigateBack = { navigateBack() },
                            onNavigateTrack = { id -> navigateTo(Screen.Track(id)) }
                        )

                        else -> OfficerDashboardScreen(
                            language = language,
                            onLanguageChange = { updateLanguage(it) },
                            onNavigateDetail = { id -> navigateTo(Screen.Detail(id)) },
                            onSwitchToCitizen = { switchRole(UserRole.CITIZEN) },
                            onSignOut = { performSignOut() }
                        )
                    }
                }
            }
        } else {
            Scaffold(
                modifier = Modifier.fillMaxSize(),
                snackbarHost = { SnackbarHost(snackbarHostState) },
                topBar = {
                    CitizenTopBar(
                        currentLanguage = language,
                        onLanguageChange = { updateLanguage(it) },
                        currentRole = userRole,
                        isAdminAuthorized = authUser?.isAdmin == true,
                        onRoleChange = { switchRole(it) },
                        onOpenAbout = { navigateTo(Screen.About) }
                    )
                },
                bottomBar = {
                    NavigationBar(
                        containerColor = Color.White,
                        contentColor = TextPrimary,
                        tonalElevation = 0.dp,
                        modifier = Modifier.testTag("citizen_bottom_nav")
                    ) {
                        NavigationBarItem(
                            selected = currentScreen is Screen.Home,
                            onClick = {
                                citizenBackStack.clear()
                                citizenBackStack.add(Screen.Home)
                            },
                            icon = {
                                Icon(
                                    imageVector = if (currentScreen is Screen.Home) Icons.Filled.Home else Icons.Outlined.Home,
                                    contentDescription = Localization.t("nav_home", language)
                                )
                            },
                            label = {
                                Text(
                                    text = Localization.t("nav_home", language),
                                    fontSize = 11.sp,
                                    fontWeight = if (currentScreen is Screen.Home) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = PrimaryBlue,
                                selectedTextColor = PrimaryBlue,
                                indicatorColor = BlueTint,
                                unselectedIconColor = TextSecondary,
                                unselectedTextColor = TextSecondary
                            )
                        )

                        NavigationBarItem(
                            selected = currentScreen is Screen.Report,
                            onClick = { navigateTo(Screen.Report()) },
                            icon = {
                                Icon(
                                    imageVector = if (currentScreen is Screen.Report) Icons.Filled.AddCircle else Icons.Outlined.AddCircle,
                                    contentDescription = Localization.t("nav_report", language)
                                )
                            },
                            label = {
                                Text(
                                    text = Localization.t("nav_report", language),
                                    fontSize = 11.sp,
                                    fontWeight = if (currentScreen is Screen.Report) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = PrimaryBlue,
                                selectedTextColor = PrimaryBlue,
                                indicatorColor = BlueTint,
                                unselectedIconColor = TextSecondary,
                                unselectedTextColor = TextSecondary
                            )
                        )

                        NavigationBarItem(
                            selected = currentScreen is Screen.MyComplaints,
                            onClick = { navigateTo(Screen.MyComplaints()) },
                            icon = {
                                Icon(
                                    imageVector = if (currentScreen is Screen.MyComplaints) Icons.AutoMirrored.Filled.FormatListBulleted else Icons.AutoMirrored.Outlined.FormatListBulleted,
                                    contentDescription = Localization.t("nav_my_complaints", language)
                                )
                            },
                            label = {
                                Text(
                                    text = Localization.t("nav_my_complaints", language),
                                    fontSize = 11.sp,
                                    fontWeight = if (currentScreen is Screen.MyComplaints) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = PrimaryBlue,
                                selectedTextColor = PrimaryBlue,
                                indicatorColor = BlueTint,
                                unselectedIconColor = TextSecondary,
                                unselectedTextColor = TextSecondary
                            )
                        )

                        NavigationBarItem(
                            selected = currentScreen is Screen.Track,
                            onClick = { navigateTo(Screen.Track()) },
                            icon = {
                                Icon(
                                    imageVector = if (currentScreen is Screen.Track) Icons.Filled.NearMe else Icons.Outlined.NearMe,
                                    contentDescription = Localization.t("nav_track", language)
                                )
                            },
                            label = {
                                Text(
                                    text = Localization.t("nav_track", language),
                                    fontSize = 11.sp,
                                    fontWeight = if (currentScreen is Screen.Track) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = PrimaryBlue,
                                selectedTextColor = PrimaryBlue,
                                indicatorColor = BlueTint,
                                unselectedIconColor = TextSecondary,
                                unselectedTextColor = TextSecondary
                            )
                        )

                        NavigationBarItem(
                            selected = currentScreen is Screen.Settings || currentScreen is Screen.About,
                            onClick = { navigateTo(Screen.Settings) },
                            icon = {
                                Icon(
                                    imageVector = if (currentScreen is Screen.Settings || currentScreen is Screen.About) Icons.Filled.Person else Icons.Outlined.Person,
                                    contentDescription = Localization.t("nav_settings", language)
                                )
                            },
                            label = {
                                Text(
                                    text = Localization.t("nav_settings", language),
                                    fontSize = 11.sp,
                                    fontWeight = if (currentScreen is Screen.Settings || currentScreen is Screen.About) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = PrimaryBlue,
                                selectedTextColor = PrimaryBlue,
                                indicatorColor = BlueTint,
                                unselectedIconColor = TextSecondary,
                                unselectedTextColor = TextSecondary
                            )
                        )
                    }
                }
            ) { innerPadding ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(MainBg)
                        .padding(innerPadding)
                ) {
                    AnimatedContent(
                        targetState = currentScreen,
                        transitionSpec = { fadeIn() togetherWith fadeOut() },
                        label = "CitizenScreenTransition"
                    ) { screen ->
                        when (screen) {
                            is Screen.Home -> HomeScreen(
                                language = language,
                                onNavigateReport = { navigateTo(Screen.Report()) },
                                onNavigateTrack = { navigateTo(Screen.Track()) },
                                onNavigateComplaints = { navigateTo(Screen.MyComplaints()) },
                                onNavigateCategory = { cat -> navigateTo(Screen.MyComplaints(cat)) },
                                onComplaintClick = { id -> navigateTo(Screen.Detail(id)) }
                            )

                            is Screen.Report -> SubmitComplaintScreen(
                                language = language,
                                initialCategory = screen.category,
                                onNavigateBack = { navigateBack() },
                                onViewComplaint = { id -> navigateTo(Screen.Detail(id)) },
                                onTrackComplaint = { id -> navigateTo(Screen.Track(id)) }
                            )

                            is Screen.MyComplaints -> MyComplaintsScreen(
                                language = language,
                                initialCategoryFilter = screen.category,
                                onComplaintClick = { id -> navigateTo(Screen.Detail(id)) },
                                onNavigateReport = { navigateTo(Screen.Report()) }
                            )

                            is Screen.Track -> TrackComplaintScreen(
                                language = language,
                                initialComplaintId = screen.complaintId,
                                onNavigateDetail = { id -> navigateTo(Screen.Detail(id)) }
                            )

                            is Screen.Detail -> ComplaintDetailScreen(
                                complaintId = screen.complaintId,
                                language = language,
                                currentRole = UserRole.CITIZEN,
                                onNavigateBack = { navigateBack() },
                                onNavigateTrack = { id -> navigateTo(Screen.Track(id)) }
                            )

                            is Screen.About -> AboutScreen(
                                language = language
                            )

                            is Screen.Settings -> SettingsScreen(
                                currentLanguage = language,
                                onLanguageChange = { updateLanguage(it) },
                                currentRole = userRole,
                                onRoleChange = { switchRole(it) },
                                onNavigateAbout = { navigateTo(Screen.About) },
                                onSignOut = { performSignOut() }
                            )

                            else -> HomeScreen(
                                language = language,
                                onNavigateReport = { navigateTo(Screen.Report()) },
                                onNavigateTrack = { navigateTo(Screen.Track()) },
                                onNavigateComplaints = { navigateTo(Screen.MyComplaints()) },
                                onNavigateCategory = { cat -> navigateTo(Screen.MyComplaints(cat)) },
                                onComplaintClick = { id -> navigateTo(Screen.Detail(id)) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun JanSetuAuthScreen(
    language: AppLanguage,
    onLanguageChange: (AppLanguage) -> Unit,
    isLoading: Boolean,
    errorMessage: String?,
    onSignInClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MainBg)
            .padding(20.dp)
            .testTag("auth_screen"),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 460.dp)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Language selector pills
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(bottom = 20.dp)
            ) {
                AppLanguage.entries.forEach { lang ->
                    val selected = lang == language
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = if (selected) PrimaryBlue else CardBg,
                        border = BorderStroke(1.dp, if (selected) PrimaryBlue else BorderLight),
                        modifier = Modifier.clickable { onLanguageChange(lang) }
                    ) {
                        Text(
                            text = lang.label,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = if (selected) Color.White else TextPrimary,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = CardBg),
                border = BorderStroke(1.dp, BorderLight),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(PrimaryBlue),
                        contentAlignment = Alignment.Center
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.ic_jansetu_logo),
                            contentDescription = "JanSetu Logo",
                            modifier = Modifier.size(46.dp),
                            contentScale = ContentScale.Fit
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = Localization.t("app_name", language),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.ExtraBold,
                        color = DeepBlue
                    )

                    Text(
                        text = Localization.t("tagline", language),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = TealAccent,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 4.dp)
                    )

                    Text(
                        text = Localization.t("subtitle", language),
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        textAlign = TextAlign.Center,
                        lineHeight = 18.sp,
                        modifier = Modifier.padding(top = 6.dp, bottom = 18.dp)
                    )

                    // Key capabilities summary
                    Column(
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 20.dp)
                    ) {
                        AuthFeaturePill(
                            icon = Icons.Default.LocationCity,
                            text = Localization.t("step_1_desc", language)
                        )
                        AuthFeaturePill(
                            icon = Icons.Default.AutoAwesome,
                            text = Localization.t("step_2_desc", language)
                        )
                        AuthFeaturePill(
                            icon = Icons.Default.VerifiedUser,
                            text = Localization.t("track_privacy_badge", language)
                        )
                    }

                    if (!errorMessage.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = RedTint,
                            border = BorderStroke(1.dp, Color(0xFFFECACA)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 14.dp)
                        ) {
                            Text(
                                text = errorMessage,
                                style = MaterialTheme.typography.bodySmall,
                                color = DangerRed,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }

                    Button(
                        onClick = onSignInClick,
                        enabled = !isLoading,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("google_sign_in_button"),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PrimaryBlue,
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        if (isLoading) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                color = Color.White,
                                strokeWidth = 2.dp
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Text("Signing in...", fontWeight = FontWeight.Bold)
                        } else {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.Login,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Sign in with Google",
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = SlateTint,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Shield,
                                contentDescription = null,
                                tint = TextSecondary,
                                modifier = Modifier.size(15.dp)
                            )
                            Text(
                                text = Localization.t("prototype_notice", language),
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary,
                                fontSize = 10.sp,
                                lineHeight = 14.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AuthFeaturePill(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    text: String
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = SlateTint,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = PrimaryBlue,
                modifier = Modifier.size(17.dp)
            )
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall,
                color = TextPrimary,
                fontSize = 12.sp
            )
        }
    }
}
