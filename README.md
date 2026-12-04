# JanSetu 2.0

**One City. One Platform. Better Civic Services.**

JanSetu 2.0 is a multilingual Android civic infrastructure reporting, issue intelligence, and transparent resolution platform built with **Kotlin**, **Jetpack Compose**, **Material Design 3**, **Firebase Authentication**, **Cloud Firestore**, **Firebase Storage**, **Firebase App Check**, and **Firebase AI Logic (Gemini)**.

> **Prototype Disclaimer:** JanSetu 2.0 is a scalable civic technology prototype. It is not an official municipal or government service and does not perform official municipal dispatch. AI-generated triage results are advisory and require human verification.

---

## Core Capabilities

### Citizen Experience
- **6 City-Wide Civic Categories & Subcategories**: Road Infrastructure, Sanitation & Waste Management, Water Supply & Drainage, Electricity & Street Infrastructure, Public Spaces & Facilities, and Other Civic Issues.
- **Multilingual UI (`English`, `हिन्दी`, `मराठी`)**: Real-time language switching persisted to `/users/{uid}`, plus multilingual voice dictation via `RecognizerIntent`.
- **Transparent Location & Map Experience**:
  - Real GPS capture via Fused Location Provider (`ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`).
  - Android 13+ asynchronous forward/reverse `Geocoder` lookup and preset municipal zones.
  - Lightweight offline-safe **Schematic Zone Pinboard** (`JanSetuMapPicker`) with explicit **coordinate provenance badges** (`Real GPS Fix`, `Geocoded Address`, `Manual Schematic Pin (Approx.)`, `City Zone Preset (Approx.)`, or `No Coordinates Captured Yet`), plus an external **Open Google Maps** deep-link (`geo:` / Google Maps URL) for live tiled street views.
  - GPS-based **Nearby** distance sorting with Haversine distance badges and a schematic `CivicIssueMapView` cluster/report overlay.
- **Cloud-Backed Photo Evidence (`Firebase Storage`)**:
  - Zero-permission Android Photo Picker (`PickMultipleVisualMedia`) and Camera capture (`TakePicturePreview`).
  - Client-side JPEG compression (max 1280px, <= 5 MB) uploaded via `JanSetuStorageManager` to `complaints/{reporterUid}/{complaintDocId}/evidence_*.jpg` with progress tracking and retryable failure handling before Firestore write.
  - Backward-compatible graceful fallback UI (`SubcomposeAsyncImage`) if older reports contain legacy local `content://` or `file://` URIs.
- **Multimodal Gemini AI Triage & Inline Civic Assistant**:
  - `Firebase.ai` (`gemini-3.8-flash`) structured JSON triage (complaint text + optional scaled image bitmap, confidence/uncertainty flags, advisory disclaimer).
  - Streaming multilingual Q&A assistant in English, Hindi, or Marathi.
- **PII-Sanitized Public Tracking & Post-Resolution Feedback**:
  - 6-stage lifecycle timeline (plus explicit `REJECTED` branch), private contact subcollection isolation, and citizen 1–5 star verification feedback enabled after `RESOLVED`.

### Administrator Control Centre (RBAC-Protected)
- **Trusted Server-Side Admin Authorization**:
  - Citizen and Officer experiences are strictly separated (`UserRole.CITIZEN` vs `UserRole.OFFICER`).
  - Administrator status is granted strictly via server-provisioned `/admins/{uid}` documents (client writes denied in `firestore.rules`) or server-signed Firebase Auth custom claims (`admin == true`), with **no hardcoded personal email allowlists**.
  - Citizens can view and copy their Firebase UID inside `Settings -> Profile Information` for trusted admin provisioning.
- **Operations Overview & Workflows**:
  - Real-time KPI summary cards, category donut chart, priority bar chart, urgent queue alerts, and timeline activity feed.
  - Full officer triage: status lifecycle transitions (with mandatory rejection reason validation and cloud-uploaded resolution proof photos to `resolutions/{complaintDocId}/proof_*.jpg`), priority override, department reassignment, category override, private `internal_notes`, immutable `audit_logs`, and interactive `issue_clusters` review.

---

## Setup & Deployment Requirements

1. **Firebase Project (`gen-lang-client-0384744545`)**:
   - Cloud Firestore Enterprise database `ai-studio-android-jansetu-af8663c9-c657-4ab7-ab57-d87c64bd00e1`, Google Sign-In, Firebase AI Logic, and App Check (`recaptcha_site_key` in `firebase_applet_config.xml`) are configured in `app/google-services.json`.
   - **Enable Firebase Storage in Firebase Console**: Open Firebase Console -> **Storage** -> initialize the default bucket (`gen-lang-client-0384744545.firebasestorage.app`).
   - **Deploy Storage & Firestore Rules**:
     ```bash
     firebase deploy --only firestore:rules,storage
     ```
2. **Provisioning an Administrator UID**:
   - Sign in once in the Android app with Google, open **Settings -> Profile Information**, and tap **Copy** next to **Firebase UID**.
   - In **Firebase Console -> Firestore** (database `ai-studio-android-jansetu-af8663c9-c657-4ab7-ab57-d87c64bd00e1`), create document `/admins/{YOUR_FIREBASE_UID}` (e.g., `{ "role": "admin" }`), **or** assign custom claim `{ "admin": true }` using Firebase Admin SDK.
3. **Release Signing & App Check**:
   - Release builds use `releaseImplementation(libs.firebase.appcheck.recaptcha)` (`RecaptchaAppCheckProviderFactory` via `src/release/.../AppCheckVariant.kt`), while debug builds isolate `DebugAppCheckProviderFactory` inside `src/debug/.../AppCheckVariant.kt`.
   - Before distributing a release APK/AAB, register the release signing certificate SHA-1/SHA-256 in Firebase Project Settings and set `KEYSTORE_PATH`, `STORE_PASSWORD`, and `KEY_PASSWORD` environment variables.

---

## Known Limitations

- **Schematic Canvas vs. Embedded Google Maps Tiles**: Because a Google Maps SDK API key (`MAPS_API_KEY`) is not bundled, `JanSetuMapPicker` and `CivicIssueMapView` use a lightweight Compose vector canvas paired with real Android GPS + `Geocoder` lookups and external deep-linking into Google Maps rather than embedded interactive Google Maps SDK street tiles.
- **Live Device Hardware & Live Backend Verification**: Physical camera capture, GPS sensor fixes, Credential Manager bottom-sheet sign-in on device, and live Firebase Storage bucket uploads require a physical Android device or Play-Services-enabled emulator connected to the initialized Firebase project.

---

## Build & Testing

- **Compile Kotlin (Debug & Release Variants)**:
  ```bash
  gradle :app:compileDebugKotlin :app:compileReleaseKotlin
  ```
- **Build Debug APK**:
  ```bash
  gradle :app:assembleDebug
  ```
- **Run Unit & Robolectric Tests** (offline Maven repo path shown for container environments):
  ```bash
  JAVA_TOOL_OPTIONS="-Drobolectric.dependency.repo.url=file:///home/appuser/.m2/repository" gradle :app:testDebugUnitTest
  ```
- **Firestore & Storage Security Rules Emulator Tests**:
  ```bash
  firebase emulators:exec --only firestore,storage "node --test firestore.test.js storage.test.js"
  ```
