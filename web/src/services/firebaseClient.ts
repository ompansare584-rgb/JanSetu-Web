import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { type Auth, getAuth } from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';
import { type FirebaseStorage, getStorage } from 'firebase/storage';

const DEFAULT_PROJECT_ID = 'gen-lang-client-0384744545';
const DEFAULT_DATABASE_ID = 'ai-studio-android-jansetu-af8663c9-c657-4ab7-ab57-d87c64bd00e1';
const DEFAULT_STORAGE_BUCKET = 'gen-lang-client-0384744545.firebasestorage.app';
const DEFAULT_API_KEY = 'AIzaSyDf6X0pvsMsJ-jVpYcXEIEUuqkIRsZZTjk';
const DEFAULT_MESSAGING_SENDER_ID = '321100812093';
const DEFAULT_APP_ID = '1:321100812093:web:3062b1fa7d721f8db23f54';

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim() || DEFAULT_API_KEY,
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim() ||
    `${DEFAULT_PROJECT_ID}.firebaseapp.com`,
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim() || DEFAULT_PROJECT_ID,
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim() || DEFAULT_STORAGE_BUCKET,
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim() ||
    DEFAULT_MESSAGING_SENDER_ID,
  appId: (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim() || DEFAULT_APP_ID,
};

const databaseId =
  (import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '').trim() || DEFAULT_DATABASE_ID;

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;
let cachedAi: AI | null = null;
let appCheckInitialized = false;

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

export function getDatabaseId(): string {
  return databaseId;
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (cachedApp) return cachedApp;

  cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

  if (!appCheckInitialized && typeof window !== 'undefined') {
    appCheckInitialized = true;
    const debugToken = (import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN ?? '').trim();
    if (debugToken) {
      (window as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
        debugToken === 'true' ? true : debugToken;
    }

    const siteKey = (import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY ?? '').trim();
    if (siteKey) {
      try {
        initializeAppCheck(cachedApp, {
          provider: new ReCaptchaV3Provider(siteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (err) {
        console.warn('[AppCheck] Initialization skipped or failed:', err);
      }
    }
  }

  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedDb = getFirestore(app, databaseId);
  return cachedDb;
}

export function getFirebaseStorage(): FirebaseStorage | null {
  if (cachedStorage) return cachedStorage;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedStorage = getStorage(app, `gs://${firebaseConfig.storageBucket}`);
  return cachedStorage;
}

export function getFirebaseAi(): AI | null {
  if (cachedAi) return cachedAi;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedAi = getAI(app, { backend: new GoogleAIBackend() });
  return cachedAi;
}
