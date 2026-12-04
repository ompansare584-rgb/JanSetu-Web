import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Lock,
  MapPin,
  Search,
  XCircle,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import {
  formatShortTime,
  PriorityBadge,
  StatusBadge,
  TimelineView,
} from '../components/CommonUi';
import { t } from '../localization/translations';
import { sanitizeForPublicTracking } from '../services/issueClusterEngine';
import {
  ComplaintStatus,
  getEffectivePriority,
  getStatusLocalizedName,
} from '../types/complaint';

export function TrackComplaintPage() {
  const { id } = useParams<{ id?: string }>();
  const { language, complaints, getComplaintById } = useJanSetu();
  const navigate = useNavigate();

  const [inputId, setInputId] = useState((id ?? '').toUpperCase());
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      setInputId(id.toUpperCase());
      setSearchError(null);
    }
  }, [id]);

  const activeMatch = useMemo(() => {
    const trimmed = inputId.trim();
    const raw = trimmed ? getComplaintById(trimmed) : complaints[0];
    return raw ? sanitizeForPublicTracking(raw) : null;
  }, [complaints, getComplaintById, inputId]);

  const recentIds = useMemo(
    () => complaints.slice(0, 4).map((c) => c.id),
    [complaints],
  );

  function handleTrack(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = inputId.trim();
    if (!trimmed) {
      setSearchError(t('track_hint', language));
      return;
    }
    const found = getComplaintById(trimmed);
    if (found) {
      setSearchError(null);
    } else {
      setSearchError(`No complaint found with ID '${trimmed}'. Please check and retry.`);
    }
  }

  return (
    <div data-testid="track_complaint_screen" className="pb-10">
      <div className="bg-white border-b border-borderLight px-4 h-14 flex items-center">
        <h1 className="text-base font-bold text-textPrimary">
          {t('track_title', language)}
        </h1>
      </div>

      <div className="p-4 space-y-4">
        <form onSubmit={handleTrack} className="flex gap-2">
          <input
            type="text"
            value={inputId}
            onChange={(e) => {
              setInputId(e.target.value.toUpperCase());
              setSearchError(null);
            }}
            placeholder={t('track_hint', language)}
            data-testid="track_input_field"
            className="flex-1 h-12 px-3.5 rounded-xl border border-borderLight bg-white text-sm font-bold text-textPrimary placeholder:font-normal placeholder:text-textSecondary focus:outline-none focus:border-primary"
          />
          <button
            type="submit"
            data-testid="btn_do_track"
            aria-label={t('btn_track', language)}
            className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center hover:bg-[#1E4AC0] transition-colors shrink-0"
          >
            <Search className="w-5 h-5" />
          </button>
        </form>

        {recentIds.length > 0 && (
          <div>
            <p className="text-[11px] font-bold text-textSecondary mb-1.5">
              {t('recent_complaints', language)}
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recentIds.map((sampleId) => (
                <button
                  key={sampleId}
                  type="button"
                  onClick={() => {
                    setInputId(sampleId);
                    setSearchError(null);
                  }}
                  className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white border border-borderLight text-[11px] font-semibold text-primary hover:bg-blueTint transition-colors"
                >
                  {sampleId}
                </button>
              ))}
            </div>
          </div>
        )}

        {searchError && (
          <div className="p-3 rounded-xl bg-redTint border border-[#FECACA] text-xs text-redText">
            {searchError}
          </div>
        )}

        {!activeMatch && !searchError && (
          <div className="jansetu-card p-4 text-xs text-textSecondary">
            {t('empty_complaints', language)}
          </div>
        )}

        {activeMatch && (
          <div className="space-y-4">
            <div className="jansetu-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-base font-bold text-deepBlue">
                  {activeMatch.id}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <PriorityBadge
                    priority={getEffectivePriority(activeMatch)}
                    lang={language}
                  />
                  <StatusBadge status={activeMatch.status} lang={language} />
                </div>
              </div>

              <h2 className="text-base font-bold text-textPrimary">
                {activeMatch.title}
              </h2>

              <div className="flex items-center gap-1.5 text-xs text-textSecondary">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {activeMatch.locality} • {activeMatch.ward}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-textSecondary">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Submitted: {formatShortTime(activeMatch.createdAt)}</span>
              </div>

              <div className="rounded-lg bg-slateTint px-2.5 py-1.5 flex items-center gap-1.5 text-[10px] text-textSecondary">
                <Lock className="w-3 h-3 shrink-0" />
                <span>{t('track_privacy_badge', language)}</span>
              </div>
            </div>

            <div className="jansetu-card p-4">
              <h3 className="text-base font-bold text-textPrimary mb-4">
                {t('status_timeline', language)}
              </h3>
              <TimelineView
                events={activeMatch.timeline}
                currentStatus={activeMatch.status}
                lang={language}
              />
            </div>

            {activeMatch.status === ComplaintStatus.REJECTED &&
              activeMatch.rejectionReason && (
                <div className="rounded-2xl bg-redTint border border-[#FECACA] p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-redText">
                    <XCircle className="w-4 h-4" />
                    <span>
                      {getStatusLocalizedName(ComplaintStatus.REJECTED, language)}
                    </span>
                  </div>
                  <p className="text-xs text-textPrimary">
                    {activeMatch.rejectionReason}
                  </p>
                </div>
              )}

            {activeMatch.status === ComplaintStatus.RESOLVED &&
              activeMatch.resolutionNote && (
                <div className="rounded-2xl bg-greenTint border border-[#BBF7D0] p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-greenText">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('resolution_evidence', language)}</span>
                  </div>
                  <p className="text-xs text-textPrimary">
                    {activeMatch.resolutionNote}
                  </p>
                </div>
              )}

            <button
              type="button"
              onClick={() => navigate(`/complaint/${activeMatch.id}`)}
              className="w-full h-11 rounded-xl border border-primary text-primary text-xs font-bold hover:bg-blueTint transition-colors"
            >
              View Full Complaint Details
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
