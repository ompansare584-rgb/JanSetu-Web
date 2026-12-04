import { useMemo } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  Info,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { formatAnalyticsNotice, t } from '../localization/translations';
import { computeAnalytics } from '../services/issueClusterEngine';
import {
  ALL_CATEGORIES,
  ALL_PRIORITIES,
  ALL_STATUSES,
  ComplaintStatus,
  getCategoryLocalizedName,
  getEffectivePriority,
  getPriorityLocalizedName,
  getStatusLocalizedName,
  PriorityLevel,
} from '../types/complaint';

export function AnalyticsPage({ embedded = false }: { embedded?: boolean }) {
  const { language, complaints, clusters } = useJanSetu();

  const snapshot = useMemo(
    () => computeAnalytics(complaints, clusters.length),
    [complaints, clusters.length],
  );
  const totalCount = snapshot.totalComplaints;

  const categoryCounts = useMemo(
    () =>
      ALL_CATEGORIES.map((cat) => {
        const count = complaints.filter((c) => c.category === cat).length;
        return {
          cat,
          count,
          pct: totalCount === 0 ? 0 : Math.round((count / totalCount) * 100),
        };
      }),
    [complaints, totalCount],
  );

  const statusCounts = useMemo(
    () =>
      ALL_STATUSES.map((st) => {
        const count = complaints.filter((c) => c.status === st).length;
        return {
          st,
          count,
          pct: totalCount === 0 ? 0 : Math.round((count / totalCount) * 100),
        };
      }),
    [complaints, totalCount],
  );

  const priorityCounts = useMemo(
    () =>
      ALL_PRIORITIES.map((pr) => {
        const count = complaints.filter(
          (c) => getEffectivePriority(c) === pr,
        ).length;
        return {
          pr,
          count,
          pct: totalCount === 0 ? 0 : Math.round((count / totalCount) * 100),
        };
      }),
    [complaints, totalCount],
  );

  const statusColor: Record<ComplaintStatus, string> = {
    [ComplaintStatus.SUBMITTED]: 'bg-primary',
    [ComplaintStatus.UNDER_REVIEW]: 'bg-[#4338CA]',
    [ComplaintStatus.VERIFIED]: 'bg-tealAccent',
    [ComplaintStatus.ASSIGNED]: 'bg-amberText',
    [ComplaintStatus.IN_PROGRESS]: 'bg-[#0284C7]',
    [ComplaintStatus.RESOLVED]: 'bg-greenText',
    [ComplaintStatus.REJECTED]: 'bg-redText',
  };

  const priorityColor: Record<PriorityLevel, string> = {
    [PriorityLevel.CRITICAL]: 'bg-redText',
    [PriorityLevel.HIGH]: 'bg-amberText',
    [PriorityLevel.MEDIUM]: 'bg-[#EAB308]',
    [PriorityLevel.LOW]: 'bg-textSecondary',
  };

  return (
    <div
      data-testid="analytics_screen"
      className={embedded ? 'space-y-4' : 'p-4 space-y-4 pb-10'}
    >
      <div className="flex items-center gap-2">
        <BarChart3 className="w-6 h-6 text-tealAccent" />
        <h1 className="text-xl font-extrabold text-textPrimary">
          {t('analytics_title', language)}
        </h1>
      </div>

      <div className="rounded-xl bg-[#F1F5F9] p-2.5 flex items-center gap-2 text-xs text-textSecondary">
        <Info className="w-4 h-4 shrink-0" />
        <span>{formatAnalyticsNotice(totalCount, language)}</span>
      </div>

      {/* 2x2 Impact Metric Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="jansetu-card p-3.5 space-y-1.5">
          <div className="w-9 h-9 rounded-full bg-greenTint text-greenText flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-2xl font-extrabold text-greenText">
            {snapshot.resolutionRatePct}%
          </p>
          <p className="text-xs font-bold text-textPrimary">
            {t('stat_resolution_rate', language)}
          </p>
          <p className="text-[11px] text-textSecondary">
            {snapshot.resolvedCount} of {totalCount} fixed
          </p>
        </div>

        <div className="jansetu-card p-3.5 space-y-1.5">
          <div className="w-9 h-9 rounded-full bg-redTint text-redText flex items-center justify-center">
            <AlertCircle className="w-5 h-5" />
          </div>
          <p className="text-2xl font-extrabold text-redText">
            {snapshot.highCriticalPct}%
          </p>
          <p className="text-xs font-bold text-textPrimary">
            {t('stat_high_priority_pct', language)}
          </p>
          <p className="text-[11px] text-textSecondary">
            {snapshot.highCriticalCount} urgent issues
          </p>
        </div>

        <div className="jansetu-card p-3.5 space-y-1.5">
          <div className="w-9 h-9 rounded-full bg-blueTint text-primary flex items-center justify-center">
            <Copy className="w-5 h-5" />
          </div>
          <p className="text-2xl font-extrabold text-primary">
            {snapshot.clusterCount}
          </p>
          <p className="text-xs font-bold text-textPrimary">
            {t('stat_duplicates_reviewed', language)}
          </p>
          <p className="text-[11px] text-textSecondary">
            {snapshot.duplicateLinkedCount} linked reports
          </p>
        </div>

        <div className="jansetu-card p-3.5 space-y-1.5">
          <div className="w-9 h-9 rounded-full bg-amberTint text-amberText flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <p className="text-2xl font-extrabold text-amberText">
            {snapshot.avgResolutionHours !== null
              ? `${snapshot.avgResolutionHours.toFixed(1)}h`
              : '—'}
          </p>
          <p className="text-xs font-bold text-textPrimary">Avg Resolution Time</p>
          <p className="text-[11px] text-textSecondary">
            {snapshot.resolvedCount > 0
              ? `Across ${snapshot.resolvedCount} resolved`
              : 'No resolved issues yet'}
          </p>
        </div>
      </div>

      {/* Category Distribution */}
      <div className="jansetu-card p-4 space-y-3">
        <h2 className="text-base font-bold text-textPrimary">
          {t('category_distribution', language)}
        </h2>
        <div className="space-y-3">
          {categoryCounts.map(({ cat, count, pct }) => (
            <div key={cat}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-textPrimary">
                  {getCategoryLocalizedName(cat, language)}
                </span>
                <span className="text-textSecondary">
                  {count} ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slateTint overflow-hidden">
                <div
                  className="h-full bg-tealAccent rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Status Distribution */}
      <div className="jansetu-card p-4 space-y-3">
        <h2 className="text-base font-bold text-textPrimary">
          {t('status_distribution', language)}
        </h2>
        <div className="space-y-3">
          {statusCounts.map(({ st, count, pct }) => (
            <div key={st}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-textPrimary">
                  {getStatusLocalizedName(st, language)}
                </span>
                <span className="text-textSecondary">
                  {count} ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slateTint overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${statusColor[st]}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Priority Distribution */}
      <div className="jansetu-card p-4 space-y-3">
        <h2 className="text-base font-bold text-textPrimary">
          {t('priority_distribution', language)}
        </h2>
        <div className="space-y-3">
          {priorityCounts.map(({ pr, count, pct }) => (
            <div key={pr}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-textPrimary">
                  {getPriorityLocalizedName(pr, language)}
                </span>
                <span className="text-textSecondary">
                  {count} ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slateTint overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${priorityColor[pr]}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
