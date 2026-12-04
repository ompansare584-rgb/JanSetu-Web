import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Edit3,
  FilePlus2,
  Flame,
  ImageOff,
  Lock,
  MapPin,
  Shield,
  Star,
  Tag,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { t } from '../localization/translations';
import {
  addCitizenFeedback,
  editCitizenComplaint,
  subscribeAuditLogs,
  subscribeComplaintFeedback,
  subscribeInternalNotes,
  subscribePrivateContact,
} from '../services/repository';
import { hasAnyLegacyLocalAttachment, isLegacyLocalUri } from '../services/storageService';
import {
  type AuditLogEntry,
  type CitizenFeedback,
  CivicDepartment,
  ComplaintStatus,
  departmentFromRaw,
  getAllPhotoUris,
  getCategoryLocalizedName,
  getEffectivePriority,
  getStatusLocalizedName,
  type OfficerNote,
  UserRole,
} from '../types/complaint';
import {
  AiAnalysisCard,
  formatDateTime,
  PriorityBadge,
  StatusBadge,
  TimelineView,
} from '../components/CommonUi';
import {
  CategoryOverrideModal,
  DepartmentAssignModal,
  InternalNoteModal,
  PriorityOverrideModal,
  StatusUpdateModal,
} from '../components/officer/OfficerModals';

function PhotoCard({ uri, alt, label }: { uri: string; alt: string; label: string }) {
  const [failed, setFailed] = useState(false);
  const legacy = isLegacyLocalUri(uri);

  if (legacy || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slateTint">
        <ImageOff className="w-7 h-7 text-textSecondary mb-1.5" />
        <p className="text-xs text-textSecondary">{label}</p>
      </div>
    );
  }

  return (
    <img
      src={uri}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language, user, activeRole, getComplaintById } = useJanSetu();

  const complaint = getComplaintById(id || '');
  const isAdmin = activeRole === UserRole.OFFICER && Boolean(user?.isAdmin);
  const viewerUid = user?.uid ?? '';
  const docKey = complaint ? complaint.docId || complaint.id : '';
  const actorLabel = user?.displayName?.trim() || 'Municipal Officer';

  const [internalNotes, setInternalNotes] = useState<OfficerNote[]>([]);
  const [feedback, setFeedback] = useState<CitizenFeedback | null>(null);
  const [privateContact, setPrivateContact] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [actionFeedback, setActionFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  // Officer Modals
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showCatModal, setShowCatModal] = useState(false);

  // Citizen Edit Modal (allowed strictly while SUBMITTED and owner)
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLocality, setEditLocality] = useState('');
  const [editWard, setEditWard] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Citizen feedback form state
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackResolvedConfirmed, setFeedbackResolvedConfirmed] = useState(true);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  useEffect(() => {
    if (!docKey) {
      setInternalNotes([]);
      setFeedback(null);
      setPrivateContact(null);
      setAuditLogs([]);
      return;
    }
    const unsubNotes = subscribeInternalNotes(docKey, isAdmin, setInternalNotes);
    const unsubFeedback = subscribeComplaintFeedback(docKey, viewerUid, isAdmin, setFeedback);
    const unsubContact = subscribePrivateContact(docKey, viewerUid, isAdmin, setPrivateContact);
    const unsubAudit = subscribeAuditLogs(docKey, isAdmin, setAuditLogs);

    return () => {
      unsubNotes();
      unsubFeedback();
      unsubContact();
      unsubAudit();
    };
  }, [docKey, viewerUid, isAdmin]);

  function openCitizenEditModal() {
    if (!complaint) return;
    setEditTitle(complaint.title);
    setEditDesc(complaint.description);
    setEditLocality(complaint.locality);
    setEditWard(complaint.ward);
    setEditError(null);
    setShowEditModal(true);
  }

  async function handleSaveCitizenEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!complaint || isSavingEdit) return;
    setIsSavingEdit(true);
    setEditError(null);
    try {
      await editCitizenComplaint(complaint, {
        title: editTitle,
        description: editDesc,
        locality: editLocality,
        ward: editWard,
      });
      setShowEditModal(false);
      setActionFeedback({ message: 'Report details updated.', isError: false });
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save edits.');
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleSubmitFeedback() {
    if (!complaint || isSubmittingFeedback) return;
    setIsSubmittingFeedback(true);
    try {
      await addCitizenFeedback(
        complaint,
        feedbackRating,
        feedbackResolvedConfirmed,
        feedbackComment,
      );
      setActionFeedback({ message: 'Thank you for your feedback.', isError: false });
    } catch (err) {
      setActionFeedback({
        message: err instanceof Error ? err.message : 'Failed to save feedback.',
        isError: true,
      });
    } finally {
      setIsSubmittingFeedback(false);
    }
  }

  const photos = complaint ? getAllPhotoUris(complaint) : [];
  const canCitizenEdit =
    Boolean(complaint) &&
    !isAdmin &&
    complaint?.reporterUid === viewerUid &&
    complaint?.status === ComplaintStatus.SUBMITTED;

  return (
    <div data-testid="complaint_detail_screen" className="min-h-screen bg-mainBg pb-12">
      {/* Top Detail Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-borderLight h-14 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-textPrimary hover:bg-slateTint transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-bold text-deepBlue truncate">
            {complaint?.id || t('complaint_details_title', language)}
          </span>
          {isAdmin && (
            <span className="px-2 py-0.5 rounded-lg bg-slateTint text-deepBlue text-[10px] font-bold shrink-0">
              OFFICER VIEW
            </span>
          )}
        </div>

        {canCitizenEdit && (
          <button
            type="button"
            onClick={openCitizenEditModal}
            data-testid="btn_edit_complaint"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-borderLight text-xs font-semibold text-primary hover:bg-blueTint transition-colors shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>
        )}
      </header>

      {!complaint ? (
        <div className="max-w-3xl mx-auto p-10 text-center text-sm text-textSecondary">
          Complaint not found.
        </div>
      ) : (
        <div className="max-w-3xl mx-auto p-4 space-y-4">
          {actionFeedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between ${
                actionFeedback.isError
                  ? 'bg-redTint border-[#FECACA] text-redText'
                  : 'bg-greenTint border-[#BBF7D0] text-greenText'
              }`}
            >
              <span>{actionFeedback.message}</span>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                className="underline ml-2"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Badges + Timestamp */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge status={complaint.status} lang={language} />
              <PriorityBadge priority={getEffectivePriority(complaint)} lang={language} />
            </div>
            <span className="text-[11px] text-textSecondary">
              {formatDateTime(complaint.createdAt)}
            </span>
          </div>

          {/* Title + Category + Location + Dept */}
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-textPrimary leading-snug">
              {complaint.title}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-blueTint text-primary text-xs font-bold">
                {getCategoryLocalizedName(complaint.category, language)}
                {complaint.subcategory ? ` • ${complaint.subcategory}` : ''}
              </span>

              <span className="inline-flex items-center gap-1 text-xs text-textSecondary">
                <MapPin className="w-3.5 h-3.5" />
                {complaint.locality} • {complaint.ward}
              </span>
            </div>

            {complaint.assignedDepartment && (
              <p className="text-xs font-semibold text-deepBlue">
                {t('ai_suggested_dept', language)}: {complaint.assignedDepartment}
              </p>
            )}
          </div>

          {/* Officer Operations Control Card */}
          {isAdmin && (
            <div className="rounded-2xl bg-[#F0F4FF] border border-[#D4E2FF] p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-deepBlue">
                <Shield className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold">Officer Operations Control</h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(true)}
                  className="h-9 rounded-xl bg-primary text-white text-xs font-bold flex items-center justify-center gap-1 hover:bg-[#1E4AC0] transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Status
                </button>
                <button
                  type="button"
                  onClick={() => setShowPriorityModal(true)}
                  className="h-9 rounded-xl bg-white border border-borderLight text-textPrimary text-xs font-semibold flex items-center justify-center gap-1 hover:bg-slateTint transition-colors"
                >
                  <Flame className="w-3.5 h-3.5 text-amberText" />
                  Priority
                </button>
                <button
                  type="button"
                  onClick={() => setShowNoteModal(true)}
                  className="h-9 rounded-xl bg-white border border-borderLight text-textPrimary text-xs font-semibold flex items-center justify-center gap-1 hover:bg-slateTint transition-colors"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-primary" />
                  Note
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(true)}
                  className="h-9 rounded-xl bg-white border border-borderLight text-textPrimary text-xs font-semibold flex items-center justify-center gap-1 hover:bg-slateTint transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5 text-deepBlue" />
                  Assign Dept
                </button>
                <button
                  type="button"
                  onClick={() => setShowCatModal(true)}
                  className="h-9 rounded-xl bg-white border border-borderLight text-textPrimary text-xs font-semibold flex items-center justify-center gap-1 hover:bg-slateTint transition-colors"
                >
                  <Tag className="w-3.5 h-3.5 text-tealAccent" />
                  Category
                </button>
              </div>
            </div>
          )}

          {/* Evidence Photo(s) */}
          {photos.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-textPrimary">
                  {t('evidence_photo', language)}
                </span>
                {hasAnyLegacyLocalAttachment(photos) && (
                  <span className="px-2 py-0.5 rounded bg-slateTint text-[10px] font-medium text-textSecondary">
                    Legacy Local URI
                  </span>
                )}
              </div>

              {photos.length === 1 ? (
                <div className="w-full h-52 rounded-[14px] overflow-hidden border border-borderLight bg-slateTint">
                  <PhotoCard
                    uri={photos[0]}
                    alt="Complaint Evidence Photo"
                    label={t('photo_local_unavailable', language)}
                  />
                </div>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {photos.map((uri, idx) => (
                    <div
                      key={`${uri}-${idx}`}
                      className="w-56 h-40 shrink-0 rounded-[14px] overflow-hidden border border-borderLight bg-slateTint"
                    >
                      <PhotoCard
                        uri={uri}
                        alt={`Complaint Evidence ${idx + 1}`}
                        label={t('photo_local_unavailable', language)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Description + Privacy/Contact Card */}
          <div className="jansetu-card p-4 space-y-3">
            <h2 className="text-xs font-bold text-textSecondary">
              Citizen Report Description
            </h2>
            <p className="text-sm text-textPrimary leading-relaxed whitespace-pre-wrap">
              {complaint.description}
            </p>

            {privateContact ? (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-deepBlue pt-1">
                <User className="w-4 h-4 text-tealAccent shrink-0" />
                <span>Citizen Contact: {privateContact}</span>
              </div>
            ) : (
              !isAdmin && (
                <div className="flex items-center gap-1.5 text-[11px] text-textSecondary pt-1">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('track_privacy_badge', language)}</span>
                </div>
              )
            )}
          </div>

          {/* AI Analysis Card */}
          {complaint.aiAnalysis && (
            <AiAnalysisCard aiAnalysis={complaint.aiAnalysis} lang={language} />
          )}

          {/* Rejection Card */}
          {complaint.status === ComplaintStatus.REJECTED && complaint.rejectionReason && (
            <div className="rounded-2xl bg-redTint border border-[#FECACA] p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-redText">
                <XCircle className="w-5 h-5" />
                <h2 className="text-sm font-bold">
                  {getStatusLocalizedName(ComplaintStatus.REJECTED, language)}
                </h2>
              </div>
              <p className="text-sm text-textPrimary">{complaint.rejectionReason}</p>
            </div>
          )}

          {/* Resolution Evidence Card */}
          {complaint.status === ComplaintStatus.RESOLVED && complaint.resolutionNote && (
            <div className="rounded-2xl bg-greenTint border border-[#BBF7D0] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-greenText">
                <CheckCircle2 className="w-5 h-5" />
                <h2 className="text-sm font-bold">{t('resolution_evidence', language)}</h2>
              </div>
              <p className="text-sm text-textPrimary">{complaint.resolutionNote}</p>

              {complaint.resolutionPhotoUri && (
                <div className="w-full h-44 rounded-xl overflow-hidden bg-slateTint border border-borderLight">
                  <PhotoCard
                    uri={complaint.resolutionPhotoUri}
                    alt="Resolution Proof Photo"
                    label={t('photo_local_unavailable', language)}
                  />
                </div>
              )}
            </div>
          )}

          {/* Citizen Post-Resolution Feedback Card */}
          {complaint.status === ComplaintStatus.RESOLVED &&
            (complaint.reporterUid === viewerUid || feedback !== null) && (
              <div className="jansetu-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-deepBlue">
                  {t('feedback_title', language)}
                </h2>

                {feedback ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-5 h-5 ${
                            star <= feedback.rating
                              ? 'text-amberText fill-amberText'
                              : 'text-borderLight'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-textPrimary">
                      {feedback.resolvedConfirmed
                        ? 'Resolution confirmed by citizen.'
                        : 'Citizen requested follow-up inspection.'}
                    </p>
                    {feedback.comment && (
                      <p className="text-xs text-textSecondary">{feedback.comment}</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFeedbackRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-0.5"
                        >
                          <Star
                            className={`w-7 h-7 ${
                              star <= feedbackRating
                                ? 'text-amberText fill-amberText'
                                : 'text-borderLight'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <label className="flex items-center gap-2 text-xs text-textPrimary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={feedbackResolvedConfirmed}
                        onChange={(e) => setFeedbackResolvedConfirmed(e.target.checked)}
                        className="w-4 h-4 accent-primary"
                      />
                      Confirm issue has been resolved satisfactorily
                    </label>

                    <input
                      type="text"
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="Optional comment on repair quality..."
                      className="w-full h-10 rounded-xl border border-borderLight px-3 text-sm text-textPrimary focus:outline-none focus:border-primary"
                    />

                    <button
                      type="button"
                      disabled={isSubmittingFeedback}
                      onClick={handleSubmitFeedback}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
                    >
                      {t('feedback_submit', language)}
                    </button>
                  </div>
                )}
              </div>
            )}

          {/* Staff Internal Notes (Admin Only) */}
          {isAdmin && internalNotes.length > 0 && (
            <div className="jansetu-card p-4 space-y-2.5">
              <h2 className="text-sm font-bold text-deepBlue">
                {t('internal_notes_title', language)}
              </h2>
              <div className="space-y-2">
                {internalNotes.map((note) => (
                  <div key={note.id} className="rounded-xl bg-slateTint p-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-deepBlue">{note.author}</span>
                      {note.timestamp > 0 && (
                        <span className="text-textSecondary">
                          {formatDateTime(note.timestamp)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-textPrimary">{note.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Admin Audit Trail (Admin Only) */}
          {isAdmin && auditLogs.length > 0 && (
            <div className="jansetu-card p-4 space-y-2">
              <h2 className="text-sm font-bold text-deepBlue">Admin Audit Trail</h2>
              <div className="space-y-1">
                {auditLogs.slice(0, 6).map((entry) => (
                  <p key={entry.id} className="text-[11px] text-textSecondary">
                    • [{entry.action}] {entry.details} ({entry.actorName})
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Status Timeline */}
          <div className="pt-2 space-y-3">
            <h2 className="text-base font-bold text-textPrimary">
              {t('status_timeline', language)}
            </h2>
            <TimelineView
              events={complaint.timeline}
              currentStatus={complaint.status}
              lang={language}
            />
          </div>

          <button
            type="button"
            onClick={() => navigate(`/track/${encodeURIComponent(complaint.id)}`)}
            className="w-full h-11 rounded-xl border border-borderLight bg-white text-sm font-semibold text-primary hover:bg-blueTint transition-colors"
          >
            {t('btn_track_publicly', language)}
          </button>
        </div>
      )}

      {/* Citizen Edit Modal */}
      {showEditModal && complaint && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-borderLight w-full max-w-md p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-textPrimary">Edit Submitted Report</h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
                aria-label="Close edit modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCitizenEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-textPrimary mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-10 rounded-xl border border-borderLight px-3 text-sm text-textPrimary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-textPrimary mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-borderLight px-3 py-2 text-sm text-textPrimary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-textPrimary mb-1">
                  Locality
                </label>
                <input
                  type="text"
                  value={editLocality}
                  onChange={(e) => setEditLocality(e.target.value)}
                  className="w-full h-10 rounded-xl border border-borderLight px-3 text-sm text-textPrimary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-textPrimary mb-1">
                  Ward
                </label>
                <input
                  type="text"
                  value={editWard}
                  onChange={(e) => setEditWard(e.target.value)}
                  className="w-full h-10 rounded-xl border border-borderLight px-3 text-sm text-textPrimary focus:outline-none focus:border-primary"
                />
              </div>
              {editError && <p className="text-xs text-redText">{editError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
                >
                  {t('cancel', language)}
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
                >
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Officer Modals */}
      {showStatusModal && complaint && (
        <StatusUpdateModal
          complaint={complaint}
          language={language}
          actorName={actorLabel}
          onClose={() => setShowStatusModal(false)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}
      {showPriorityModal && complaint && (
        <PriorityOverrideModal
          complaint={complaint}
          language={language}
          actorName={actorLabel}
          onClose={() => setShowPriorityModal(false)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}
      {showNoteModal && complaint && (
        <InternalNoteModal
          complaint={complaint}
          language={language}
          actorName={actorLabel}
          onClose={() => setShowNoteModal(false)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}
      {showDeptModal && complaint && (
        <DepartmentAssignModal
          complaint={complaint}
          language={language}
          actorName={actorLabel}
          initialDept={departmentFromRaw(complaint.assignedDepartment) ?? CivicDepartment.GENERAL_ADMIN}
          onClose={() => setShowDeptModal(false)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}
      {showCatModal && complaint && (
        <CategoryOverrideModal
          complaint={complaint}
          language={language}
          actorName={actorLabel}
          onClose={() => setShowCatModal(false)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}
    </div>
  );
}
