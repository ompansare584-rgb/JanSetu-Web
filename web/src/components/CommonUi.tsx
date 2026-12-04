import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Construction,
  Copy,
  Droplets,
  Flame,
  Globe,
  Home,
  Info,
  Lightbulb,
  List,
  MapPin,
  Navigation,
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Trees,
  X,
  XCircle,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { APP_LANGUAGES, t } from '../localization/translations';
import {
  type AiAnalysisResult,
  type AppLanguageCode,
  categoryFromRaw,
  ComplaintCategory,
  ComplaintStatus,
  type DuplicateSuggestion,
  getPriorityLocalizedName,
  getStatusLocalizedName,
  PriorityLevel,
  type TimelineEvent,
  UserRole,
} from '../types/complaint';

export function formatDateTime(ts: number): string {
  if (!ts) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function formatShortTime(ts: number): string {
  if (!ts) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: ComplaintCategory;
  className?: string;
}) {
  switch (category) {
    case ComplaintCategory.ROADS:
      return <Construction className={className} />;
    case ComplaintCategory.SANITATION:
      return <Trash2 className={className} />;
    case ComplaintCategory.WATER_DRAINAGE:
      return <Droplets className={className} />;
    case ComplaintCategory.ELECTRICITY:
      return <Lightbulb className={className} />;
    case ComplaintCategory.PUBLIC_SPACES:
      return <Trees className={className} />;
    default:
      return <MapPin className={className} />;
  }
}

export function StatusBadge({
  status,
  lang,
}: {
  status: ComplaintStatus;
  lang: AppLanguageCode;
}) {
  const styleMap: Record<ComplaintStatus, { bg: string; text: string; dot: string }> = {
    [ComplaintStatus.SUBMITTED]: {
      bg: 'bg-[#EFF4FF]',
      text: 'text-[#2457D6]',
      dot: 'bg-[#2457D6]',
    },
    [ComplaintStatus.UNDER_REVIEW]: {
      bg: 'bg-[#EEF2FF]',
      text: 'text-[#4338CA]',
      dot: 'bg-[#4338CA]',
    },
    [ComplaintStatus.VERIFIED]: {
      bg: 'bg-[#F0FDFA]',
      text: 'text-[#0D9488]',
      dot: 'bg-[#0D9488]',
    },
    [ComplaintStatus.ASSIGNED]: {
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#D97706]',
      dot: 'bg-[#D97706]',
    },
    [ComplaintStatus.IN_PROGRESS]: {
      bg: 'bg-[#E0F2FE]',
      text: 'text-[#0284C7]',
      dot: 'bg-[#0284C7]',
    },
    [ComplaintStatus.RESOLVED]: {
      bg: 'bg-[#DCFCE7]',
      text: 'text-[#15803D]',
      dot: 'bg-[#15803D]',
    },
    [ComplaintStatus.REJECTED]: {
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#DC2626]',
      dot: 'bg-[#DC2626]',
    },
  };

  const s = styleMap[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-xl text-[11px] font-semibold ${s.bg} ${s.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {getStatusLocalizedName(status, lang)}
    </span>
  );
}

export function PriorityBadge({
  priority,
  lang,
}: {
  priority: PriorityLevel;
  lang: AppLanguageCode;
}) {
  const styleMap: Record<
    PriorityLevel,
    { bg: string; text: string; dot: string; hasFlame: boolean }
  > = {
    [PriorityLevel.LOW]: {
      bg: 'bg-[#F1F5F9]',
      text: 'text-[#667085]',
      dot: 'bg-[#667085]',
      hasFlame: false,
    },
    [PriorityLevel.MEDIUM]: {
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#D97706]',
      dot: 'bg-[#D97706]',
      hasFlame: false,
    },
    [PriorityLevel.HIGH]: {
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#DC2626]',
      dot: 'bg-[#DC2626]',
      hasFlame: true,
    },
    [PriorityLevel.CRITICAL]: {
      bg: 'bg-[#FFE4E6]',
      text: 'text-[#DC2626]',
      dot: 'bg-[#DC2626]',
      hasFlame: true,
    },
  };

  const s = styleMap[priority];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xl text-[11px] font-bold ${s.bg} ${s.text}`}
    >
      {s.hasFlame ? (
        <Flame className="w-3 h-3" />
      ) : (
        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      )}
      {getPriorityLocalizedName(priority, lang)}
    </span>
  );
}

export function CitizenTopBar() {
  const { language, setLanguage, user, activeRole, switchRole } = useJanSetu();
  const navigate = useNavigate();
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const canSwitchRole = Boolean(user?.isAdmin) || activeRole === UserRole.OFFICER;

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-borderLight h-14 px-4 flex items-center justify-between">
      <Link to="/" className="flex items-center gap-2.5 min-h-[44px]">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <Building2 className="w-4 h-4 text-white" />
        </div>
        <span className="text-[17px] font-bold text-deepBlue tracking-tight">
          {t('app_name', language)}
        </span>
      </Link>

      <div className="flex items-center gap-1.5">
        {canSwitchRole && (
          <button
            type="button"
            data-testid="role_switcher_pill"
            onClick={() => {
              const target =
                activeRole === UserRole.CITIZEN ? UserRole.OFFICER : UserRole.CITIZEN;
              switchRole(target);
              navigate(target === UserRole.OFFICER ? '/officer' : '/');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-slateTint border border-borderLight text-[11px] font-semibold text-deepBlue hover:bg-[#E2E8F0] transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            {activeRole === UserRole.CITIZEN
              ? t('role_citizen', language)
              : t('role_officer', language)}
          </button>
        )}

        <button
          type="button"
          data-testid="topbar_about_button"
          onClick={() => navigate('/about')}
          aria-label={t('nav_about', language)}
          className="w-10 h-10 rounded-xl flex items-center justify-center text-textSecondary hover:bg-slateTint transition-colors"
        >
          <Info className="w-5 h-5" />
        </button>

        <div className="relative">
          <button
            type="button"
            data-testid="language_selector_button"
            onClick={() => setLangMenuOpen((prev) => !prev)}
            aria-label="Select Language"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-textSecondary hover:bg-slateTint transition-colors"
          >
            <Globe className="w-5 h-5" />
          </button>

          {langMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setLangMenuOpen(false)}
              />
              <div className="absolute right-0 mt-1 w-40 bg-white border border-borderLight rounded-xl shadow-lg py-1 z-50">
                {APP_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setLanguage(lang.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-sm flex items-center justify-between hover:bg-slateTint ${
                      lang.code === language
                        ? 'font-bold text-primary'
                        : 'font-normal text-textPrimary'
                    }`}
                  >
                    <span>{lang.label}</span>
                    {lang.code === language && <Check className="w-3.5 h-3.5 text-primary" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function CitizenShell({ children }: { children: React.ReactNode }) {
  const { language, syncError } = useJanSetu();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { path: '/', label: t('nav_home', language), icon: Home },
    { path: '/report', label: t('nav_report', language), icon: PlusCircle },
    { path: '/complaints', label: t('nav_my_complaints', language), icon: List },
    { path: '/track', label: t('nav_track', language), icon: Navigation },
    { path: '/settings', label: t('nav_settings', language), icon: Settings },
  ];

  const isNavActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-mainBg flex flex-col md:flex-row">
      {/* Tablet/Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:flex-col md:w-20 lg:w-56 shrink-0 bg-white border-r border-borderLight sticky top-0 h-screen">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-borderLight">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          <span className="hidden lg:block text-[17px] font-bold text-deepBlue">
            {t('app_name', language)}
          </span>
        </div>

        <nav className="flex-1 p-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                  active
                    ? 'bg-blueTint text-primary font-bold'
                    : 'text-textSecondary hover:bg-slateTint font-medium'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="hidden lg:inline truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-borderLight hidden lg:block">
          <p className="text-[11px] text-textSecondary leading-relaxed">
            {t('prototype_badge', language)}
          </p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <CitizenTopBar />

        {syncError && (
          <div className="bg-redTint border-b border-[#FECACA] px-4 py-2 text-xs text-redText max-w-4xl mx-auto w-full">
            {syncError}
          </div>
        )}

        <main className="flex-1 pb-20 md:pb-8">
          <div className="max-w-3xl mx-auto w-full">{children}</div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          data-testid="citizen_bottom_nav"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-borderLight h-16 px-1 grid grid-cols-5"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className="flex flex-col items-center justify-center gap-0.5 min-h-[48px]"
              >
                <span
                  className={`px-3 py-1 rounded-full transition-colors ${
                    active ? 'bg-blueTint text-primary' : 'text-textSecondary'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span
                  className={`text-[10px] truncate max-w-[68px] ${
                    active ? 'font-bold text-primary' : 'font-medium text-textSecondary'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export function JanSetuSearchField({
  value,
  onChange,
  placeholder,
  testId = 'search_field',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  testId?: string;
}) {
  return (
    <div className="relative flex items-center bg-white border border-borderLight rounded-xl px-3.5 h-12 focus-within:border-primary transition-colors">
      <Search className="w-4 h-4 text-textSecondary shrink-0 mr-2.5" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        data-testid={testId}
        className="w-full bg-transparent text-sm text-textPrimary placeholder:text-textSecondary focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="p-1 text-textSecondary hover:text-textPrimary"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function AiAnalysisCard({
  aiAnalysis,
  lang,
  onInspectDuplicate,
  onApplyCategory,
  duplicateSuggestions = [],
}: {
  aiAnalysis: AiAnalysisResult;
  lang: AppLanguageCode;
  onInspectDuplicate?: (id: string) => void;
  onApplyCategory?: (cat: ComplaintCategory) => void;
  duplicateSuggestions?: DuplicateSuggestion[];
}) {
  const firstDup = duplicateSuggestions[0];

  return (
    <div className="jansetu-card p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blueTint border border-[#D0E1FD] text-[11px] font-bold text-primary">
          <Sparkles className="w-3.5 h-3.5" />
          {aiAnalysis.isAiGenerated ? 'Gemini AI' : t('ai_fallback_tag', lang)}
        </span>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-greenTint text-[10px] font-medium text-greenText">
          <CheckCircle2 className="w-3 h-3" />
          {t('ai_advisory_tag', lang)}
        </span>
      </div>

      {aiAnalysis.possibleSafetyConcern && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-redTint border border-[#FECACA] text-redText text-xs font-bold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t('ai_safety_alert', lang)}</span>
        </div>
      )}

      {(aiAnalysis.imageUnclear || aiAnalysis.uncertaintyNote.trim().length > 0) && (
        <div className="p-2.5 rounded-xl bg-amberTint border border-[#FDE68A] text-[#78350F] text-[11px] leading-relaxed">
          {aiAnalysis.uncertaintyNote.trim() ||
            'Attached image is unclear — human reviewer should verify details.'}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-blueTint flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="text-[11px] text-textSecondary">
              {t('ai_suggested_category', lang)}
            </p>
            <p className="text-sm font-bold text-textPrimary">
              {aiAnalysis.suggestedCategory}
            </p>
          </div>
        </div>
        {onApplyCategory && aiAnalysis.suggestedCategory.trim() && (
          <button
            type="button"
            onClick={() => onApplyCategory(categoryFromRaw(aiAnalysis.suggestedCategory))}
            className="px-2.5 py-1 rounded-lg bg-blueTint text-primary text-xs font-bold hover:bg-[#DCE7FE] transition-colors"
          >
            Apply
          </button>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-redTint flex items-center justify-center shrink-0">
          <Flame className="w-4 h-4 text-redText" />
        </div>
        <div>
          <p className="text-[11px] text-textSecondary">
            {t('ai_suggested_priority', lang)}
          </p>
          <p className="text-sm font-bold text-redText">{aiAnalysis.suggestedPriority}</p>
        </div>
      </div>

      <div>
        <p className="text-xs font-bold text-textSecondary">Summary</p>
        <p className="text-xs text-textPrimary leading-relaxed mt-0.5">
          {aiAnalysis.summary}
        </p>
      </div>

      {aiAnalysis.detectedProblem.trim() && (
        <div>
          <p className="text-xs font-bold text-textSecondary">Detected Problem</p>
          <p className="text-xs text-textPrimary mt-0.5">{aiAnalysis.detectedProblem}</p>
        </div>
      )}

      <div>
        <p className="text-xs font-bold text-textSecondary">
          {t('ai_suggested_dept', lang)}
        </p>
        <p className="text-xs font-semibold text-deepBlue mt-0.5">
          {aiAnalysis.suggestedDepartment}
        </p>
      </div>

      <p className="text-[11px] text-textSecondary leading-relaxed">
        {t('ai_reasoning', lang)}: {aiAnalysis.priorityReason}
      </p>

      {aiAnalysis.safetyImplications.trim() && (
        <p className="text-[11px] text-textSecondary leading-relaxed">
          Safety Implications: {aiAnalysis.safetyImplications}
        </p>
      )}

      {aiAnalysis.missingInformation.length > 0 && (
        <p className="text-[11px] text-amberText leading-relaxed">
          {t('ai_missing_info', lang)}: {aiAnalysis.missingInformation.join(', ')}
        </p>
      )}

      {firstDup && (
        <button
          type="button"
          onClick={() => onInspectDuplicate?.(firstDup.existingComplaintId)}
          className="w-full flex items-center justify-between p-3 rounded-xl bg-blueTint border border-[#D0E1FD] text-left hover:bg-[#E4EDFF] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Copy className="w-4 h-4 text-primary shrink-0" />
            <div>
              <p className="text-[11px] font-bold text-deepBlue">
                {t('duplicate_alert_title', lang)}
              </p>
              <p className="text-[11px] text-primary">
                {duplicateSuggestions.length} similar report(s) found (
                {firstDup.existingComplaintId})
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-primary shrink-0" />
        </button>
      )}
    </div>
  );
}

export function DuplicateAlertCard({
  duplicates,
  lang,
  onInspect,
}: {
  duplicates: DuplicateSuggestion[];
  lang: AppLanguageCode;
  onInspect: (id: string) => void;
}) {
  if (duplicates.length === 0) return null;

  return (
    <div className="rounded-[14px] bg-amberTint border border-[#FDE68A] p-3.5 space-y-2">
      <div className="flex items-center gap-1.5">
        <Copy className="w-4 h-4 text-amberText" />
        <h4 className="text-sm font-bold text-[#78350F]">
          {t('duplicate_alert_title', lang)}
        </h4>
      </div>
      <p className="text-xs text-[#92400E]">{t('duplicate_alert_msg', lang)}</p>

      <div className="space-y-2">
        {duplicates.map((dup) => (
          <div
            key={dup.existingComplaintId}
            className="bg-white border border-borderLight rounded-xl p-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-primary">
                  {dup.existingComplaintId}
                </span>
                <StatusBadge status={dup.status} lang={lang} />
              </div>
              <p className="text-xs font-semibold text-textPrimary truncate mt-0.5">
                {dup.existingTitle}
              </p>
              <p className="text-[11px] text-textSecondary truncate">
                {dup.similarityReason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspect(dup.existingComplaintId)}
              className="shrink-0 px-2.5 py-1.5 rounded-lg border border-borderLight text-[11px] font-semibold text-primary hover:bg-blueTint transition-colors"
            >
              {t('btn_inspect_duplicate', lang)}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TimelineView({
  events,
  currentStatus,
  lang,
}: {
  events: TimelineEvent[];
  currentStatus: ComplaintStatus;
  lang: AppLanguageCode;
}) {
  const activeStages: ComplaintStatus[] = [
    ComplaintStatus.SUBMITTED,
    ComplaintStatus.UNDER_REVIEW,
    ComplaintStatus.VERIFIED,
    ComplaintStatus.ASSIGNED,
    ComplaintStatus.IN_PROGRESS,
    ComplaintStatus.RESOLVED,
  ];

  const isRejected = currentStatus === ComplaintStatus.REJECTED;
  let currentStageIndex = 0;
  if (isRejected) {
    const completedIndexes = events
      .map((ev) => activeStages.indexOf(ev.status))
      .filter((idx) => idx >= 0);
    currentStageIndex = completedIndexes.length > 0 ? Math.max(...completedIndexes) : 0;
  } else {
    currentStageIndex = Math.max(0, activeStages.indexOf(currentStatus));
  }

  const displayedStages = isRejected
    ? [...activeStages.slice(0, currentStageIndex + 1), ComplaintStatus.REJECTED]
    : activeStages;

  return (
    <div className="w-full">
      {displayedStages.map((stage, idx) => {
        const isRejectedNode = stage === ComplaintStatus.REJECTED;
        const isCompleted = isRejectedNode || idx <= currentStageIndex;
        const isCurrent =
          (isRejected && isRejectedNode) || (!isRejected && idx === currentStageIndex);
        const isUpcoming = !isRejected && idx > currentStageIndex;
        const matchingEvent = [...events].reverse().find((ev) => ev.status === stage);

        const circleColors = isRejectedNode
          ? 'bg-redTint border-redText text-redText'
          : isCompleted && stage === ComplaintStatus.RESOLVED
            ? 'bg-greenTint border-greenText text-greenText'
            : isCompleted && stage === ComplaintStatus.ASSIGNED
              ? 'bg-tealTint border-tealAccent text-tealAccent'
              : isCompleted
                ? 'bg-blueTint border-primary text-primary'
                : 'bg-slateTint border-borderLight text-textSecondary';

        const lineColor =
          idx < currentStageIndex || (isRejected && idx === currentStageIndex)
            ? isRejected && idx === currentStageIndex
              ? 'bg-redText'
              : 'bg-primary'
            : 'bg-borderLight';

        return (
          <div key={stage} className="flex items-start gap-3">
            <div className="flex flex-col items-center w-8 shrink-0">
              <div
                className={`w-7 h-7 rounded-full border-[1.5px] flex items-center justify-center ${circleColors}`}
              >
                {isRejectedNode ? (
                  <XCircle className="w-3.5 h-3.5" />
                ) : isCompleted ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Circle className="w-3 h-3" />
                )}
              </div>
              {idx < displayedStages.length - 1 && (
                <div className={`w-0.5 h-10 ${lineColor}`} />
              )}
            </div>

            <div className="flex-1 pb-4 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-sm ${
                    isCurrent ? 'font-bold' : 'font-semibold'
                  } ${
                    isRejectedNode
                      ? 'text-redText'
                      : isUpcoming
                        ? 'text-textSecondary'
                        : 'text-textPrimary'
                  }`}
                >
                  {getStatusLocalizedName(stage, lang)}
                </span>
                <span className="text-[11px] text-textSecondary shrink-0">
                  {matchingEvent ? formatShortTime(matchingEvent.timestamp) : isUpcoming ? '—' : ''}
                </span>
              </div>
              {matchingEvent ? (
                <p
                  className={`text-xs mt-0.5 leading-relaxed ${
                    isRejectedNode ? 'text-redText' : 'text-textSecondary'
                  }`}
                >
                  {matchingEvent.note}
                </p>
              ) : (
                isCurrent &&
                !isRejectedNode && (
                  <p className="text-xs text-textSecondary mt-0.5">
                    Active stage in municipal review workflow.
                  </p>
                )
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
