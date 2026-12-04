import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, '..', '');
  const webEnv = loadEnv(mode, '.', '');

  const pick = (key: string, fallbackKey?: string): string =>
    (webEnv[key] ||
      rootEnv[key] ||
      (fallbackKey ? webEnv[fallbackKey] || rootEnv[fallbackKey] : '') ||
      '').trim();

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(
        pick('VITE_FIREBASE_API_KEY', 'FIREBASE_API_KEY'),
      ),
      'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(
        pick('VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_AUTH_DOMAIN'),
      ),
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(
        pick('VITE_FIREBASE_PROJECT_ID', 'FIREBASE_PROJECT_ID'),
      ),
      'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(
        pick('VITE_FIREBASE_STORAGE_BUCKET', 'FIREBASE_STORAGE_BUCKET'),
      ),
      'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(
        pick('VITE_FIREBASE_MESSAGING_SENDER_ID', 'FIREBASE_MESSAGING_SENDER_ID'),
      ),
      'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify(
        pick('VITE_FIREBASE_APP_ID', 'FIREBASE_APP_ID'),
      ),
      'import.meta.env.VITE_FIREBASE_DATABASE_ID': JSON.stringify(
        pick('VITE_FIREBASE_DATABASE_ID', 'FIREBASE_DATABASE_ID'),
      ),
      'import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY': JSON.stringify(
        pick('VITE_FIREBASE_RECAPTCHA_SITE_KEY', 'FIREBASE_RECAPTCHA_SITE_KEY'),
      ),
      'import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN': JSON.stringify(
        pick('VITE_FIREBASE_APPCHECK_DEBUG_TOKEN', 'FIREBASE_APPCHECK_DEBUG_TOKEN'),
      ),
    },
    server: {
      port: 5173,
      host: true,
    },
  };
});
