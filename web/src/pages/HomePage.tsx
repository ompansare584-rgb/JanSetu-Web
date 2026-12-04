import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Construction,
  Hourglass,
  Megaphone,
  Navigation,
  Search,
  Sparkles,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { CategoryIcon, PriorityBadge, StatusBadge } from '../components/CommonUi';
import { t } from '../localization/translations';
import {
  ALL_CATEGORIES,
  ComplaintStatus,
  getCategoryLocalizedName,
  getEffectivePriority,
} from '../types/complaint';

export function HomePage() {
  const { language, user, complaints, announcements } = useJanSetu();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const total = complaints.length;
    const submitted = complaints.filter(
      (c) => c.status === ComplaintStatus.SUBMITTED,
    ).length;
    const inProgress = complaints.filter(
      (c) =>
        c.status === ComplaintStatus.UNDER_REVIEW ||
        c.status === ComplaintStatus.VERIFIED ||
        c.status === ComplaintStatus.ASSIGNED ||
        c.status === ComplaintStatus.IN_PROGRESS,
    ).length;
    const resolved = complaints.filter(
      (c) => c.status === ComplaintStatus.RESOLVED,
    ).length;
    return { total, submitted, inProgress, resolved };
  }, [complaints]);

  const recentComplaints = useMemo(() => complaints.slice(0, 4), [complaints]);
  const greetingName =
    user?.displayName?.split(' ')[0]?.trim() || 'Citizen';

  const topAnnouncement = announcements[0];

  const workflowSteps = [
    {
      step: t('step_1_title', language),
      desc: t('step_1_desc', language),
      icon: Navigation,
      bg: 'bg-blueTint',
      color: 'text-primary',
    },
    {
      step: t('step_2_title', language),
      desc: t('step_2_desc', language),
      icon: Sparkles,
      bg: 'bg-tealTint',
      color: 'text-tealAccent',
    },
    {
      step: t('step_3_title', language),
      desc: t('step_3_desc', language),
      icon: Construction,
      bg: 'bg-amberTint',
      color: 'text-amberText',
    },
    {
      step: t('step_4_title', language),
      desc: t('step_4_desc', language),
      icon: CheckCircle2,
      bg: 'bg-greenTint',
      color: 'text-greenText',
    },
  ];

  return (
    <div data-testid="home_screen" className="p-4 space-y-5">
      {topAnnouncement && (
        <div className="rounded-[14px] bg-tealTint border border-tealAccent/35 p-3 flex items-start gap-2.5">
          <Megaphone className="w-5 h-5 text-tealAccent shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-deepBlue">{topAnnouncement.title}</p>
            <p className="text-xs text-textPrimary mt-0.5">{topAnnouncement.message}</p>
          </div>
        </div>
      )}

      {/* Welcome & Primary Actions Card */}
      <section className="jansetu-card p-5">
        <h1 className="text-[22px] font-extrabold text-textPrimary">
          Hello, {greetingName}
        </h1>
        <p className="text-xs text-textSecondary mt-1 mb-4">{t('tagline', language)}</p>

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="home_report_button"
            onClick={() => navigate('/report')}
            className="w-full h-12 rounded-xl bg-primary text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#1E4AC0] transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>{t('home_action_report', language)}</span>
          </button>

          <button
            type="button"
            data-testid="home_track_button"
            onClick={() => navigate('/track')}
            className="w-full h-11 rounded-xl bg-white border border-borderLight text-textPrimary text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slateTint transition-colors"
          >
            <Search className="w-4 h-4 text-textSecondary" />
            <span>{t('home_action_track', language)}</span>
          </button>
        </div>
      </section>

      {/* 2x2 Summary Stat Grid */}
      <section className="grid grid-cols-2 gap-2.5">
        <div className="jansetu-card p-3.5 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blueTint flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-textSecondary truncate">
              {t('home_stat_total', language)}
            </p>
            <p className="text-xl font-extrabold text-textPrimary">{stats.total}</p>
          </div>
        </div>

        <div className="jansetu-card p-3.5 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-greenTint flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4 text-greenText" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-textSecondary truncate">
              {t('home_stat_submitted', language)}
            </p>
            <p className="text-xl font-extrabold text-textPrimary">{stats.submitted}</p>
          </div>
        </div>

        <div className="jansetu-card p-3.5 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#E0F2FE] flex items-center justify-center shrink-0">
            <Hourglass className="w-4 h-4 text-[#0284C7]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-textSecondary truncate">
              {t('home_stat_in_progress', language)}
            </p>
            <p className="text-xl font-extrabold text-textPrimary">{stats.inProgress}</p>
          </div>
        </div>

        <div className="jansetu-card p-3.5 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-amberTint flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-amberText" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-textSecondary truncate">
              {t('home_stat_resolved', language)}
            </p>
            <p className="text-xl font-extrabold text-textPrimary">{stats.resolved}</p>
          </div>
        </div>
      </section>

      {/* Recent Complaints */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-bold text-textPrimary">
            {t('recent_complaints', language)}
          </h2>
          <button
            type="button"
            onClick={() => navigate('/complaints')}
            className="text-xs font-bold text-primary hover:underline"
          >
            {t('view_all', language)}
          </button>
        </div>

        {recentComplaints.length === 0 ? (
          <div className="jansetu-card p-5 text-center space-y-2.5">
            <p className="text-xs text-textSecondary">
              {t('empty_complaints', language)}
            </p>
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="px-4 py-2 rounded-xl border border-borderLight text-xs font-semibold text-primary hover:bg-blueTint transition-colors"
            >
              {t('btn_submit_first', language)}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentComplaints.map((comp) => {
              const elapsedHours = Math.max(
                1,
                Math.floor((Date.now() - comp.createdAt) / 3_600_000),
              );
              return (
                <button
                  key={comp.docId || comp.id}
                  type="button"
                  data-testid={`complaint_card_${comp.id}`}
                  onClick={() => navigate(`/complaint/${comp.id}`)}
                  className="w-full jansetu-card p-3.5 flex items-center gap-3 text-left hover:border-primary/40 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-blueTint flex items-center justify-center shrink-0">
                    <CategoryIcon
                      category={comp.category}
                      className="w-5 h-5 text-primary"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-deepBlue">{comp.id}</p>
                    <p className="text-sm font-semibold text-textPrimary truncate my-0.5">
                      {comp.title}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <PriorityBadge priority={getEffectivePriority(comp)} lang={language} />
                      <StatusBadge status={comp.status} lang={language} />
                    </div>
                  </div>
                  <span className="text-[11px] text-textSecondary shrink-0">
                    {elapsedHours}h ago
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* How JanSetu Works */}
      <section>
        <h2 className="text-base font-bold text-textPrimary mb-2.5">
          {t('home_how_it_works', language)}
        </h2>
        <div className="flex gap-2.5 overflow-x-auto pb-1 md:grid md:grid-cols-2 lg:grid-cols-4">
          {workflowSteps.map((ws) => {
            const Icon = ws.icon;
            return (
              <div
                key={ws.step}
                className="shrink-0 w-48 md:w-auto jansetu-card p-3 flex flex-col justify-between min-h-[120px]"
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full ${ws.bg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${ws.color}`} />
                  </div>
                  <span className="text-xs font-bold text-textPrimary">{ws.step}</span>
                </div>
                <p className="text-[11px] text-textSecondary leading-relaxed mt-2">
                  {ws.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Browse Categories */}
      <section>
        <h2 className="text-base font-bold text-textPrimary mb-2.5">
          {t('explore_categories', language)}
        </h2>
        <div className="flex gap-2 overflow-x-auto pb-1 flex-wrap">
          {ALL_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => navigate(`/complaints?category=${category}`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-borderLight text-xs font-semibold text-textPrimary hover:border-primary/40 hover:bg-blueTint/40 transition-colors"
            >
              <CategoryIcon category={category} className="w-4 h-4 text-primary" />
              <span>{getCategoryLocalizedName(category, language)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Prototype Notice */}
      <div className="rounded-xl bg-white border border-borderLight p-3">
        <p className="text-[11px] text-textSecondary leading-relaxed">
          {t('prototype_notice', language)}
        </p>
      </div>
    </div>
  );
}
