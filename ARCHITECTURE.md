# JanSetu 2.0 Architecture

## Overview
JanSetu 2.0 follows a modular MVVM-inspired reactive architecture built with Kotlin Coroutines, `StateFlow`, Jetpack Compose, Material Design 3, and Firebase cloud services.

## Layer Breakdown

### 1. Authentication & Trusted RBAC (`com.example.auth`)
- **`JanSetuAuthManager`**: Uses Jetpack `CredentialManager` (`GetSignInWithGoogleOption` for interactive Google Sign-In, `GetGoogleIdOption` for silent auto sign-in) backed by `FirebaseAuth`.
- Synchronizes authenticated users into:
  - `/users/{uid}` (`displayName`, `role`, `preferredLanguage`)
  - `/users/{uid}/private/contact` (owner/admin-only PII email isolation)
- **Zero-Hardcoded-Email Admin Verification**: `syncAuthenticatedUserProfile()` determines `isAdmin` strictly from:
  1. Server-signed Firebase Auth custom claims (`claims["admin"] == true`), or
  2. Document existence at `/admins/{uid}` (client creates/updates/deletes blocked in `firestore.rules`).
- Non-admin accounts are blocked at both the UI (`switchActiveRole`) and backend rules layers from accessing Officer Control Centre views or mutations.

### 2. Cloud Persistence, Storage & Clustering (`com.example.data`)
- **`JanSetuStorageManager`**:
  - Compresses selected/captured images on `Dispatchers.IO` (max dimension `1280px`, JPEG quality 85% / 68% compact fallback, `<= 5 MB` cap matching `/storage.rules`).
  - Uploads citizen complaint photos to `complaints/{reporterUid}/{complaintDocId}/evidence_{index}_{uuid}.jpg` and officer resolution proofs to `resolutions/{complaintDocId}/proof_{uuid}.jpg` with per-file `UploadProgress` callbacks.
  - Exposes `isRemoteStorageUrl` / `isLegacyLocalUri` helpers so legacy reports containing local `content://` or `file://` URIs still render graceful fallback UI instead of failing silently.
- **`JanSetuRepository`**:
  - Pre-allocates Firestore document IDs (`db.collection("complaints").document()`) so citizen photo uploads complete to Firebase Storage *before* writing remote HTTPS download URLs into Firestore; failed uploads abort submission safely with retryable error feedback.
  - Maintains real-time `.snapshots()` listeners against Firestore Enterprise database `ai-studio-android-jansetu-af8663c9-c657-4ab7-ab57-d87c64bd00e1` for `complaints`, `issue_clusters`, `announcements`, and protected subcollections (`internal_notes`, `audit_logs`, `private_contact`, `feedback`).
- **`IssueClusterEngine`**:
  - Pure Kotlin geospatial (`haversineDistanceMeters`) and multi-signal similarity engine (category, proximity `<= 350m`, locality overlap, keyword Jaccard similarity, matching evidence URIs, 14-day window), live analytics calculation (`CivicAnalyticsSnapshot`), lifecycle transition validation, and public tracking PII sanitization.

### 3. Firebase AI Logic & Variant-Isolated App Check (`com.example.ai`, `AppCheckVariant.kt`)
- **Build-Variant App Check Isolation**:
  - `MainActivity.onCreate()` calls `configureAppCheck(this, intent)` before `setContent`, delegating to `installVariantAppCheckProvider(context, intent)`:
    - `src/debug/java/com/example/AppCheckVariant.kt` (`debugImplementation`): Reads `FIREBASE_APPCHECK_DEBUG_TOKEN` from launch Intent extra, persists via synchronous `.commit()`, and installs `DebugAppCheckProviderFactory`. Debug App Check artifacts and token handling are excluded from release APKs.
    - `src/release/java/com/example/AppCheckVariant.kt` (`releaseImplementation`): Reads provisioned `recaptcha_site_key` and installs `RecaptchaAppCheckProviderFactory`.
- **`GeminiAiService`**: Invokes `Firebase.ai.generativeModel("gemini-3.8-flash")` for schema-enforced multimodal JSON triage (`analyzeComplaint` with scaled `Bitmap` support) and streaming multilingual assistant responses (`streamAssistantReply` in EN/HI/MR).

### 4. Map & Location Provenance (`com.example.ui.components.JanSetuMapPicker`)
- **`LocationSource`** explicitly tracks how coordinates were obtained (`UNSET`, `GPS_DEVICE`, `GEOCODED_ADDRESS`, `MANUAL_CANVAS_PIN`, `MUNICIPAL_PRESET`).
- Coordinates are never fabricated when GPS signals fail (`fetchGpsLocation`) or when `Geocoder` returns no match.
- Both `JanSetuMapPicker` and `CivicIssueMapView` clearly label the offline-safe vector canvas as a schematic pinboard/overlay and provide deep-linking to Google Maps for tiled street visualization.

### 5. Security Rules & Emulator Verification (`/firestore.rules`, `/storage.rules`)
- **`/firestore.rules`**: Default-deny, authenticated-only reads/writes, strict field schema + 5-item `photoUris` string validation, PII isolation (`private_contact`, `/users/{uid}/private`), admin-only `internal_notes` and `audit_logs`, locked citizen edits post-`SUBMITTED`, and `/admins/{uid}` + `admin == true` custom claim RBAC. Verified via `/firestore.test.js` (6/6 tests).
- **`/storage.rules`**: Default-deny, authenticated reads, owner-only `/complaints/{reporterUid}/...` uploads, admin-only `/resolutions/...` writes/deletes, `image/*` MIME validation, and 5 MB size cap. Verified via `/storage.test.js` (4/4 tests).
