import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  FileText,
  HelpCircle,
  Info,
  LogOut,
  RefreshCw,
  Shield,
  User,
  UserCog,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { APP_LANGUAGES, t } from '../localization/translations';
import { UserRole } from '../types/complaint';

export function SettingsPage() {
  const {
    language,
    setLanguage,
    user,
    activeRole,
    switchRole,
    refreshSync,
    signOut,
  } = useJanSetu();
  const navigate = useNavigate();

  const [showRefreshNotice, setShowRefreshNotice] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const currentUid = user?.uid ?? 'Unavailable';

  function copyUid() {
    navigator.clipboard?.writeText(currentUid).then(() => setCopiedUid(true));
  }

  return (
    <div data-testid="settings_screen" className="pb-10">
      <div className="bg-white border-b border-borderLight px-4 h-14 flex items-center">
        <h1 className="text-base font-bold text-textPrimary">
          {t('nav_settings', language)}
        </h1>
      </div>

      <div className="p-4 space-y-3.5">
        {/* Language Card */}
        <section className="jansetu-card p-4">
          <h2 className="text-sm font-bold text-textPrimary mb-2">Language</h2>
          <div className="divide-y divide-borderLight/60">
            {APP_LANGUAGES.map((lang) => {
              const selected = lang.code === language;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className="w-full py-2.5 flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Info
                      className={`w-4 h-4 ${
                        selected ? 'text-primary' : 'text-textSecondary'
                      }`}
                    />
                    <span
                      className={`text-sm ${
                        selected
                          ? 'font-bold text-primary'
                          : 'font-medium text-textPrimary'
                      }`}
                    >
                      {lang.label}
                    </span>
                  </div>
                  {selected && <Check className="w-4 h-4 text-primary" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Navigation Links Card */}
        <section className="jansetu-card divide-y divide-borderLight/60">
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slateTint/60 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-textPrimary">
              <User className="w-4 h-4 text-textSecondary" />
              Profile Information
            </span>
            <ChevronRight className="w-4 h-4 text-borderLight" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slateTint/60 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-textPrimary">
              <BarChart3 className="w-4 h-4 text-textSecondary" />
              {t('analytics_title', language)}
            </span>
            <ChevronRight className="w-4 h-4 text-borderLight" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/about')}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slateTint/60 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-textPrimary">
              <HelpCircle className="w-4 h-4 text-textSecondary" />
              Help &amp; Support
            </span>
            <ChevronRight className="w-4 h-4 text-borderLight" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/about')}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slateTint/60 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-textPrimary">
              <Info className="w-4 h-4 text-textSecondary" />
              {t('about_title', language)}
            </span>
            <ChevronRight className="w-4 h-4 text-borderLight" />
          </button>

          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slateTint/60 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-textPrimary">
              <Shield className="w-4 h-4 text-textSecondary" />
              Privacy Policy
            </span>
            <ChevronRight className="w-4 h-4 text-borderLight" />
          </button>

          <button
            type="button"
            onClick={() => setShowTermsModal(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slateTint/60 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-textPrimary">
              <FileText className="w-4 h-4 text-textSecondary" />
              Terms &amp; Conditions
            </span>
            <ChevronRight className="w-4 h-4 text-borderLight" />
          </button>
        </section>

        {/* Admin Role Switcher */}
        {(user?.isAdmin || activeRole === UserRole.OFFICER) && (
          <section className="jansetu-card p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <UserCog className="w-5 h-5 text-deepBlue" />
              <h2 className="text-sm font-bold text-textPrimary">
                Administrator Control Mode
              </h2>
            </div>
            <p className="text-xs text-textSecondary">
              Switch between the Citizen experience and the Officer operations control
              centre.
            </p>
            <button
              type="button"
              onClick={() => {
                const target =
                  activeRole === UserRole.CITIZEN
                    ? UserRole.OFFICER
                    : UserRole.CITIZEN;
                switchRole(target);
                navigate(target === UserRole.OFFICER ? '/officer' : '/');
              }}
              className="w-full h-11 rounded-xl bg-deepBlue text-white text-xs font-bold hover:bg-[#102A56] transition-colors"
            >
              {activeRole === UserRole.CITIZEN
                ? 'Switch to Officer Control Centre'
                : 'Switch to Citizen View'}
            </button>
          </section>
        )}

        {/* Sync & Sign Out */}
        <section className="jansetu-card p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-bold text-textPrimary">
              {t('demo_mode', language)}
            </h2>
          </div>
          <p className="text-xs text-textSecondary">
            {t('confirm_reset_demo', language)}
          </p>

          <button
            type="button"
            onClick={() => {
              refreshSync();
              setShowRefreshNotice(true);
            }}
            className="w-full h-10 rounded-xl border border-borderLight text-xs font-semibold text-textPrimary hover:bg-slateTint"
          >
            {t('reset_demo', language)}
          </button>

          {showRefreshNotice && (
            <p className="text-[11px] text-greenText">
              Cloud Firestore listener refreshed.
            </p>
          )}

          <button
            type="button"
            data-testid="btn_sign_out"
            onClick={() => setShowSignOutModal(true)}
            className="w-full h-10 rounded-xl border border-redText/40 text-redText text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-redTint transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </section>

        {/* Prototype Notice */}
        <div className="rounded-xl bg-amberTint border border-[#FDE68A] p-3.5 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amberText shrink-0" />
          <p className="text-[11px] text-[#78350F] leading-relaxed">
            {t('prototype_notice', language)}
          </p>
        </div>
      </div>

      {/* Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-darkNavy/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-borderLight p-5 space-y-3">
            <h3 className="text-base font-bold text-textPrimary">
              Profile &amp; Identity
            </h3>
            <div className="space-y-1 text-xs">
              <p className="text-sm font-bold text-textPrimary">
                Name: {user?.displayName || 'Authenticated User'}
              </p>
              <p className="text-textSecondary">
                Email: {user?.email || 'Verified Google Account'}
              </p>
              <p className="font-semibold text-primary pt-1">
                Active Mode:{' '}
                {activeRole === UserRole.CITIZEN
                  ? t('role_citizen', language)
                  : t('role_officer', language)}
              </p>
              {user?.isAdmin && (
                <p className="font-bold text-greenText">
                  Verified Administrator Access Enabled
                </p>
              )}
            </div>

            <div className="rounded-xl bg-slateTint p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] text-textSecondary">
                  Firebase UID (for /admins/{'{uid}'} provisioning)
                </p>
                <p className="text-[11px] font-mono text-textPrimary truncate">
                  {currentUid}
                </p>
                {copiedUid && (
                  <p className="text-[10px] text-greenText">UID copied to clipboard</p>
                )}
              </div>
              <button
                type="button"
                data-testid="btn_copy_uid"
                onClick={copyUid}
                className="shrink-0 px-2.5 py-1.5 rounded-lg border border-borderLight bg-white text-[11px] font-semibold text-textPrimary flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
            </div>

            <div className="rounded-lg bg-blueTint p-2.5 text-[11px] text-deepBlue">
              Signed in with Google via Firebase Authentication. Administrator privileges
              are granted server-side via /admins/{'{uid}'} or Firebase Auth custom
              claims.
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowProfileModal(false);
                  setCopiedUid(false);
                }}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 bg-darkNavy/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-borderLight p-5 space-y-3">
            <h3 className="text-base font-bold text-textPrimary">Privacy Policy</h3>
            <p className="text-xs text-textSecondary leading-relaxed">
              JanSetu 2.0 isolates your email and optional contact details inside
              protected user and complaint private subcollections. Public tracking views
              never expose contact details or internal officer notes.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Terms Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-darkNavy/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-borderLight p-5 space-y-3">
            <h3 className="text-base font-bold text-textPrimary">
              Terms &amp; Conditions
            </h3>
            <p className="text-xs text-textSecondary leading-relaxed">
              {t('prototype_notice', language)}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign Out Modal */}
      {showSignOutModal && (
        <div className="fixed inset-0 z-50 bg-darkNavy/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-borderLight p-5 space-y-3">
            <h3 className="text-base font-bold text-textPrimary">Sign Out</h3>
            <p className="text-xs text-textSecondary">
              Sign out of your Google account on JanSetu?
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSignOutModal(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
              >
                {t('cancel', language)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSignOutModal(false);
                  signOut();
                }}
                className="px-4 py-2 rounded-xl bg-redText text-white text-xs font-bold"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
