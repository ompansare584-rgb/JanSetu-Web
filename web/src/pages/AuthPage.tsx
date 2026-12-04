import { useState } from 'react';
import {
  AlertCircle,
  Building2,
  KeyRound,
  LogIn,
  Shield,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { APP_LANGUAGES, t } from '../localization/translations';

export function AuthPage() {
  const {
    language,
    setLanguage,
    firebaseConfigured,
    authLoading,
    signingIn,
    authError,
    signIn,
    configureFirebaseRuntime,
  } = useJanSetu();

  const [showConfigForm, setShowConfigForm] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [appIdInput, setAppIdInput] = useState('');
  const [senderIdInput, setSenderIdInput] = useState('');
  const [recaptchaInput, setRecaptchaInput] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);

  const isLoading = authLoading || signingIn;

  function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    const cleanKey = apiKeyInput.trim();
    const cleanAppId = appIdInput.trim();
    if (!cleanKey || !cleanAppId) {
      setConfigError('Firebase Web API Key and App ID are required.');
      return;
    }
    setConfigError(null);
    configureFirebaseRuntime({
      apiKey: cleanKey,
      appId: cleanAppId,
      messagingSenderId: senderIdInput.trim() || undefined,
      recaptchaSiteKey: recaptchaInput.trim() || undefined,
    });
    setShowConfigForm(false);
  }

  return (
    <div
      data-testid="auth_screen"
      className="min-h-screen bg-mainBg flex flex-col items-center justify-center p-5"
    >
      <div className="w-full max-w-[460px] flex flex-col items-center">
        {/* Language selector pills */}
        <div className="flex items-center gap-2 mb-5">
          {APP_LANGUAGES.map((lang) => {
            const selected = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`px-3.5 py-1.5 rounded-2xl text-xs font-bold border transition-colors ${
                  selected
                    ? 'bg-primary border-primary text-white'
                    : 'bg-white border-borderLight text-textPrimary hover:bg-slateTint'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>

        <div className="w-full bg-white border border-borderLight rounded-[20px] p-6 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center overflow-hidden p-1.5">
            <img
              src="/assets/ic_jansetu_logo.jpg"
              alt="JanSetu Logo"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>

          <h1 className="mt-3.5 text-2xl font-extrabold text-deepBlue">
            {t('app_name', language)}
          </h1>
          <p className="mt-1 text-sm font-bold text-tealAccent">{t('tagline', language)}</p>
          <p className="mt-1.5 mb-5 text-xs text-textSecondary leading-relaxed">
            {t('subtitle', language)}
          </p>

          {/* Key capabilities summary */}
          <div className="w-full space-y-2 mb-5 text-left">
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slateTint">
              <Building2 className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs text-textPrimary">{t('step_1_desc', language)}</span>
            </div>
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slateTint">
              <Sparkles className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs text-textPrimary">{t('step_2_desc', language)}</span>
            </div>
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slateTint">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs text-textPrimary">
                {t('track_privacy_badge', language)}
              </span>
            </div>
          </div>

          {!firebaseConfigured && (
            <div className="w-full mb-4 p-3 rounded-xl bg-amberTint border border-[#FDE68A] text-left space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amberText shrink-0 mt-0.5" />
                <div className="text-xs text-[#78350F] leading-relaxed">
                  <p className="font-bold">Firebase Web Credentials Required</p>
                  <p className="mt-0.5">
                    Set <code>VITE_FIREBASE_*</code> in <code>web/.env</code> (or AI Studio
                    Secrets) for project <code>gen-lang-client-0384744545</code>, or connect
                    below for this browser session.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowConfigForm((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {showConfigForm ? 'Hide Web Config Form' : 'Enter Firebase Web Config'}
              </button>

              {showConfigForm && (
                <form onSubmit={handleSaveConfig} className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Web API Key *"
                    className="w-full h-9 rounded-lg border border-borderLight bg-white px-2.5 text-xs text-textPrimary focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={appIdInput}
                    onChange={(e) => setAppIdInput(e.target.value)}
                    placeholder="Web App ID (1:...:web:...) *"
                    className="w-full h-9 rounded-lg border border-borderLight bg-white px-2.5 text-xs text-textPrimary focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={senderIdInput}
                    onChange={(e) => setSenderIdInput(e.target.value)}
                    placeholder="Messaging Sender ID (optional)"
                    className="w-full h-9 rounded-lg border border-borderLight bg-white px-2.5 text-xs text-textPrimary focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={recaptchaInput}
                    onChange={(e) => setRecaptchaInput(e.target.value)}
                    placeholder="reCAPTCHA v3 Site Key (optional)"
                    className="w-full h-9 rounded-lg border border-borderLight bg-white px-2.5 text-xs text-textPrimary focus:outline-none focus:border-primary"
                  />
                  {configError && <p className="text-[11px] text-redText">{configError}</p>}
                  <button
                    type="submit"
                    className="w-full h-9 rounded-lg bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0]"
                  >
                    Connect Firebase Web App
                  </button>
                </form>
              )}
            </div>
          )}

          {authError && (
            <div className="w-full mb-3.5 p-2.5 rounded-xl bg-redTint border border-[#FECACA] text-left text-xs text-redText">
              {authError}
            </div>
          )}

          <button
            type="button"
            data-testid="google_sign_in_button"
            disabled={isLoading || !firebaseConfigured}
            onClick={signIn}
            className="w-full h-12 rounded-xl bg-primary text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#1E4AC0] disabled:opacity-60 transition-colors"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </>
            )}
          </button>

          <div className="mt-3.5 w-full p-2.5 rounded-xl bg-slateTint flex items-start gap-2 text-left">
            <Shield className="w-4 h-4 text-textSecondary shrink-0 mt-0.5" />
            <p className="text-[10px] text-textSecondary leading-snug">
              {t('prototype_notice', language)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
