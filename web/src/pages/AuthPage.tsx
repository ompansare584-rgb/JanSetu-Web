import {
  Building2,
  LogIn,
  Shield,
  ShieldCheck,
  Sparkles,
  AlertCircle,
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
  } = useJanSetu();

  const isLoading = authLoading || signingIn;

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
            <div className="w-full mb-4 p-3 rounded-xl bg-amberTint border border-[#FDE68A] text-left flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amberText shrink-0 mt-0.5" />
              <div className="text-xs text-[#78350F] leading-relaxed">
                <p className="font-bold">Firebase Web Credentials Required</p>
                <p className="mt-0.5">
                  Copy <code>web/.env.example</code> to <code>web/.env</code> and add your
                  Firebase Web App keys for project{' '}
                  <code>gen-lang-client-0384744545</code> to enable Google Sign-In,
                  Firestore, Storage, and Gemini AI.
                </p>
              </div>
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
