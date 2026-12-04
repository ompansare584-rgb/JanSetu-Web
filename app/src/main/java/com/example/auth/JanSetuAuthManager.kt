package com.example.auth

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import com.example.R
import com.example.data.OperationType
import com.example.data.handleFirestoreError
import com.example.model.UserRole
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

data class JanSetuUser(
    val uid: String,
    val email: String?,
    val displayName: String?,
    val role: UserRole,
    val isAdmin: Boolean = false,
    val preferredLanguage: String = "en",
    val department: String? = null
)

object JanSetuAuthManager {
    private const val TAG = "JanSetuAuth"

    private val _currentUserState = MutableStateFlow<JanSetuUser?>(null)
    val currentUserState: StateFlow<JanSetuUser?> = _currentUserState.asStateFlow()

    private val auth: FirebaseAuth? by lazy {
        try {
            FirebaseAuth.getInstance()
        } catch (e: Exception) {
            Log.w(TAG, "FirebaseAuth not initialized or offline: ${e.message}")
            null
        }
    }

    fun getCurrentUser(): JanSetuUser? = _currentUserState.value

    fun getFirebaseUser(): FirebaseUser? = auth?.currentUser

    fun authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
        val firebaseAuth = auth
        if (firebaseAuth == null) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val listener = FirebaseAuth.AuthStateListener { instance ->
            trySend(instance.currentUser)
        }
        firebaseAuth.addAuthStateListener(listener)
        awaitClose { firebaseAuth.removeAuthStateListener(listener) }
    }

    fun attemptAutoSignIn(
        context: Context,
        credentialManager: CredentialManager,
        scope: CoroutineScope,
        onAuthSuccess: () -> Unit,
        onUnauthenticated: () -> Unit
    ) {
        if (auth?.currentUser != null) {
            onAuthSuccess()
            return
        }
        val clientId = try {
            context.getString(R.string.default_web_client_id)
        } catch (_: Exception) {
            onUnauthenticated()
            return
        }
        if (clientId.isBlank()) {
            onUnauthenticated()
            return
        }

        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(true)
            .setServerClientId(clientId)
            .setAutoSelectEnabled(true)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        scope.launch {
            try {
                val credential = credentialManager.getCredential(context, request).credential
                if (credential is CustomCredential &&
                    credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                ) {
                    val token = GoogleIdTokenCredential.createFrom(credential.data).idToken
                    val firebaseAuth = auth ?: throw IllegalStateException("FirebaseAuth unavailable")
                    firebaseAuth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
                    onAuthSuccess()
                } else {
                    onUnauthenticated()
                }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                onUnauthenticated()
            }
        }
    }

    fun onGoogleSignInClicked(
        context: Context,
        credentialManager: CredentialManager,
        scope: CoroutineScope,
        onAuthSuccess: () -> Unit,
        onAuthError: (String) -> Unit,
        onAuthCancelled: () -> Unit = {}
    ) {
        val clientId = try {
            context.getString(R.string.default_web_client_id)
        } catch (_: Exception) {
            onAuthError("Google Sign-In configuration missing.")
            return
        }
        val activityContext = context as? Activity
        if (activityContext == null) {
            onAuthError("An active screen context is required for Google Sign-In.")
            return
        }

        val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(signInOption)
            .build()

        scope.launch {
            try {
                val credential = credentialManager.getCredential(activityContext, request).credential
                if (credential is CustomCredential &&
                    credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                ) {
                    val token = GoogleIdTokenCredential.createFrom(credential.data).idToken
                    val firebaseAuth = auth ?: throw IllegalStateException("FirebaseAuth unavailable")
                    firebaseAuth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
                    onAuthSuccess()
                } else {
                    onAuthError("Unexpected credential type received.")
                }
            } catch (e: GetCredentialCancellationException) {
                Log.w(TAG, "Google Sign-In flow cancelled or dismissed: ${e.message}", e)
                onAuthCancelled()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Google Sign-In failed", e)
                onAuthError(e.localizedMessage ?: "Google Sign-In failed. Please retry.")
            }
        }
    }

    /**
     * Synchronizes authenticated Google user with `/users/{uid}`, `/users/{uid}/private/contact`,
     * and checks server-provisioned `/admins/{uid}` or Auth custom claim `admin == true` for RBAC.
     */
    suspend fun syncAuthenticatedUserProfile(
        db: FirebaseFirestore,
        firebaseUser: FirebaseUser,
        preferredLanguage: String
    ): Result<JanSetuUser> {
        val uid = firebaseUser.uid
        val displayName = (firebaseUser.displayName ?: firebaseUser.email?.substringBefore("@") ?: "JanSetu Citizen")
            .take(100)
            .ifBlank { "JanSetu Citizen" }

        return try {
            val hasAdminClaim = try {
                firebaseUser.getIdToken(false).await().claims["admin"] == true
            } catch (_: Exception) {
                false
            }

            val adminDocExists = try {
                db.collection("admins").document(uid).get().await().exists()
            } catch (_: Exception) {
                false
            }
            val isAdmin = hasAdminClaim || adminDocExists

            val userDocRef = db.collection("users").document(uid)
            val existingUserSnap = userDocRef.get().await()
            val storedLang = existingUserSnap.getString("preferredLanguage")
                ?.takeIf { it in listOf("en", "hi", "mr") }
                ?: preferredLanguage

            if (!existingUserSnap.exists()) {
                val createPayload = mapOf(
                    "userId" to uid,
                    "displayName" to displayName,
                    "role" to "citizen",
                    "preferredLanguage" to storedLang,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                userDocRef.set(createPayload).await()
            } else {
                val updatePayload = mapOf(
                    "displayName" to displayName,
                    "preferredLanguage" to storedLang,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                userDocRef.update(updatePayload).await()
            }

            // Isolate PII email inside /users/{uid}/private/contact
            val contactRef = userDocRef.collection("private").document("contact")
            val contactSnap = try {
                contactRef.get().await()
            } catch (_: Exception) {
                null
            }
            val contactPayload = mutableMapOf<String, Any>(
                "userId" to uid,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            firebaseUser.email?.takeIf { it.isNotBlank() }?.let { contactPayload["email"] = it }
            if (contactSnap != null && contactSnap.exists()) {
                val patch = contactPayload.filterKeys { it != "userId" }
                contactRef.update(patch).await()
            } else {
                contactRef.set(contactPayload, SetOptions.merge()).await()
            }

            val existingActiveRole = _currentUserState.value?.takeIf { it.uid == uid }?.role
            val activeRole = if (existingActiveRole == UserRole.OFFICER && isAdmin) {
                UserRole.OFFICER
            } else {
                UserRole.CITIZEN
            }

            val resolvedUser = JanSetuUser(
                uid = uid,
                email = firebaseUser.email,
                displayName = displayName,
                role = activeRole,
                isAdmin = isAdmin,
                preferredLanguage = storedLang,
                department = if (isAdmin) "Municipal Civic Operations" else null
            )
            _currentUserState.value = resolvedUser
            Result.success(resolvedUser)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, "users/$uid")
            // Offline fallback never elevates privilege via hardcoded email; preserves existing session claim if same UID.
            val fallbackAdmin = try {
                firebaseUser.getIdToken(false).await().claims["admin"] == true
            } catch (_: Exception) {
                _currentUserState.value?.takeIf { it.uid == uid }?.isAdmin == true
            }
            val fallbackUser = JanSetuUser(
                uid = uid,
                email = firebaseUser.email,
                displayName = displayName,
                role = UserRole.CITIZEN,
                isAdmin = fallbackAdmin,
                preferredLanguage = preferredLanguage
            )
            _currentUserState.value = fallbackUser
            Result.failure(e)
        }
    }

    suspend fun updatePreferredLanguage(db: FirebaseFirestore, languageCode: String): Result<Unit> {
        val user = _currentUserState.value ?: return Result.failure(IllegalStateException("Not signed in"))
        val safeLang = if (languageCode in listOf("en", "hi", "mr")) languageCode else "en"
        return try {
            db.collection("users").document(user.uid).update(
                mapOf(
                    "preferredLanguage" to safeLang,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            _currentUserState.value = user.copy(preferredLanguage = safeLang)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "users/${user.uid}")
            Result.failure(e)
        }
    }

    fun switchActiveRole(newRole: UserRole): Boolean {
        val current = _currentUserState.value ?: return false
        if (newRole == UserRole.OFFICER && !current.isAdmin) {
            return false
        }
        _currentUserState.value = current.copy(role = newRole)
        return true
    }

    fun signOut(
        credentialManager: CredentialManager,
        scope: CoroutineScope,
        onCleanupBeforeSignOut: suspend () -> Unit = {},
        onSignOutComplete: () -> Unit = {}
    ) {
        scope.launch {
            withContext(NonCancellable) {
                try {
                    onCleanupBeforeSignOut()
                } catch (e: Exception) {
                    Log.w(TAG, "Cleanup before signOut encountered error: ${e.message}")
                }
                try {
                    credentialManager.clearCredentialState(ClearCredentialStateRequest())
                } catch (e: Exception) {
                    Log.w(TAG, "Failed to clear credential state: ${e.message}")
                } finally {
                    try {
                        auth?.signOut()
                    } catch (e: Exception) {
                        Log.w(TAG, "FirebaseAuth signOut error: ${e.message}")
                    }
                    _currentUserState.value = null
                    onSignOutComplete()
                }
            }
        }
    }
}
