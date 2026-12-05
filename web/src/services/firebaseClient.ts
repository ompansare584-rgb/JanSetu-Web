import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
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

declare global {
  interface Window {
    __JANSETU_ENV__?: Partial<Record<string, string>>;
  }
}

function readEnv(key: string): string {
  const viteValue = (import.meta.env[key] as string | undefined)?.trim();
  if (viteValue) return viteValue;
  if (typeof window !== 'undefined') {
    const runtimeValue = window.__JANSETU_ENV__?.[key]?.trim();
    if (runtimeValue) return runtimeValue;
  }
  return '';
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
    readEnv('VITE_FIREBASE_PROJECT_ID') ||
    runtime.projectId?.trim() ||
    DEFAULT_PROJECT_ID;

  return {
    apiKey: readEnv('VITE_FIREBASE_API_KEY') || runtime.apiKey?.trim() || '',
    authDomain:
      readEnv('VITE_FIREBASE_AUTH_DOMAIN') ||
      runtime.authDomain?.trim() ||
      `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket:
      readEnv('VITE_FIREBASE_STORAGE_BUCKET') ||
      runtime.storageBucket?.trim() ||
      DEFAULT_STORAGE_BUCKET,
    messagingSenderId:
      readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') ||
      runtime.messagingSenderId?.trim() ||
      DEFAULT_MESSAGING_SENDER_ID,
    appId:
      readEnv('VITE_FIREBASE_APP_ID') ||
      runtime.appId?.trim() ||
      DEFAULT_APP_ID,
    databaseId:
      readEnv('VITE_FIREBASE_DATABASE_ID') ||
      runtime.databaseId?.trim() ||
      DEFAULT_DATABASE_ID,
    recaptchaSiteKey:
      readEnv('VITE_FIREBASE_RECAPTCHA_SITE_KEY') ||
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
    const debugToken = readEnv('VITE_FIREBASE_APPCHECK_DEBUG_TOKEN');
    if (debugToken) {
      (window as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
        debugToken === 'true' ? true : debugToken;
    }

    if (cfg.recaptchaSiteKey) {
      try {
        initializeAppCheck(cachedApp, {
          provider: new ReCaptchaEnterpriseProvider(cfg.recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (err) {
        console.warn('[AppCheck] Initialization skipped or failed:', err);
      }
    } else {
      console.warn(
        '[AppCheck] VITE_FIREBASE_RECAPTCHA_SITE_KEY is not set; App Check was not initialized.',
      );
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
