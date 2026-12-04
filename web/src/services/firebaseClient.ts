import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { type Auth, getAuth } from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';
import { type FirebaseStorage, getStorage } from 'firebase/storage';

const DEFAULT_PROJECT_ID = 'gen-lang-client-0384744545';
const DEFAULT_DATABASE_ID = 'ai-studio-android-jansetu-af8663c9-c657-4ab7-ab57-d87c64bd00e1';
const DEFAULT_STORAGE_BUCKET = 'gen-lang-client-0384744545.firebasestorage.app';
const DEFAULT_MESSAGING_SENDER_ID = '321100812093';
const DEFAULT_APP_ID = '1:321100812093:web:3062b1fa7d721f8db23f54';
const RUNTIME_CONFIG_STORAGE_KEY = 'jansetu_firebase_web_config';

export interface RuntimeFirebaseWebConfig {
  apiKey: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  databaseId?: string;
  recaptchaSiteKey?: string;
}

function readRuntimeConfig(): Partial<RuntimeFirebaseWebConfig> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RUNTIME_CONFIG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<RuntimeFirebaseWebConfig>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function resolveEffectiveConfig() {
  const runtime = readRuntimeConfig();
  const projectId =
    (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim() ||
    runtime.projectId?.trim() ||
    DEFAULT_PROJECT_ID;

  return {
    apiKey: (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim() || runtime.apiKey?.trim() || '',
    authDomain:
      (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim() ||
      runtime.authDomain?.trim() ||
      `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket:
      (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim() ||
      runtime.storageBucket?.trim() ||
      DEFAULT_STORAGE_BUCKET,
    messagingSenderId:
      (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim() ||
      runtime.messagingSenderId?.trim() ||
      DEFAULT_MESSAGING_SENDER_ID,
    appId:
      (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim() ||
      runtime.appId?.trim() ||
      DEFAULT_APP_ID,
    databaseId:
      (import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '').trim() ||
      runtime.databaseId?.trim() ||
      DEFAULT_DATABASE_ID,
    recaptchaSiteKey:
      (import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY ?? '').trim() ||
      runtime.recaptchaSiteKey?.trim() ||
      '',
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;
let cachedAi: AI | null = null;
let appCheckInitialized = false;

export function saveRuntimeFirebaseConfig(config: RuntimeFirebaseWebConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(RUNTIME_CONFIG_STORAGE_KEY, JSON.stringify(config));
  cachedApp = null;
  cachedAuth = null;
  cachedDb = null;
  cachedStorage = null;
  cachedAi = null;
  appCheckInitialized = false;
}

export function isFirebaseConfigured(): boolean {
  const cfg = resolveEffectiveConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

export function getDatabaseId(): string {
  return resolveEffectiveConfig().databaseId;
}

export function getFirebaseApp(): FirebaseApp | null {
  const cfg = resolveEffectiveConfig();
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId) return null;
  if (cachedApp) return cachedApp;

  cachedApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          storageBucket: cfg.storageBucket,
          messagingSenderId: cfg.messagingSenderId,
          appId: cfg.appId,
        });

  if (!appCheckInitialized && typeof window !== 'undefined') {
    appCheckInitialized = true;
    const debugToken = (import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN ?? '').trim();
    if (debugToken) {
      (window as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
        debugToken === 'true' ? true : debugToken;
    }

    if (cfg.recaptchaSiteKey) {
      try {
        initializeAppCheck(cachedApp, {
          provider: new ReCaptchaV3Provider(cfg.recaptchaSiteKey),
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
  cachedDb = getFirestore(app, resolveEffectiveConfig().databaseId);
  return cachedDb;
}

export function getFirebaseStorage(): FirebaseStorage | null {
  if (cachedStorage) return cachedStorage;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedStorage = getStorage(app, `gs://${resolveEffectiveConfig().storageBucket}`);
  return cachedStorage;
}

export function getFirebaseAi(): AI | null {
  if (cachedAi) return cachedAi;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedAi = getAI(app, { backend: new GoogleAIBackend() });
  return cachedAi;
}
