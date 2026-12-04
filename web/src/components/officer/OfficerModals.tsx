import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { t } from '../../localization/translations';
import {
  ALL_CATEGORIES,
  ALL_DEPARTMENTS,
  ALL_PRIORITIES,
  ALL_STATUSES,
  type AppLanguageCode,
  CivicDepartment,
  type Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DEPARTMENT_META,
  getCategoryLocalizedName,
  getEffectivePriority,
  getPriorityLocalizedName,
  getStatusLocalizedName,
  getUploadFraction,
  PRIORITY_META,
  PriorityLevel,
  STATUS_META,
  type UploadProgress,
} from '../../types/complaint';
import {
  addOfficerNote,
  overrideComplaintCategory,
  overrideComplaintPriority,
  reassignComplaintDepartment,
  updateComplaintStatus,
} from '../../services/repository';
import { PriorityBadge } from '../CommonUi';

export function StatusUpdateModal({
  complaint,
  language,
  actorName,
  initialStatus,
  onClose,
  onSuccess,
}: {
  complaint: Complaint;
  language: AppLanguageCode;
  actorName: string;
  initialStatus?: ComplaintStatus;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [selectedStatus, setSelectedStatus] = useState<ComplaintStatus>(
    initialStatus ?? complaint.status,
  );
  const [note, setNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [resolutionFile, setResolutionFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleSelectFile(file: File | undefined) {
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setResolutionFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  const isRejectionInvalid =
    selectedStatus === ComplaintStatus.REJECTED && rejectionReason.trim().length < 5;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isRejectionInvalid) return;
    setIsSubmitting(true);
    setError(null);
    setUploadProgress(null);

    try {
      await updateComplaintStatus({
        complaint,
        newStatus: selectedStatus,
        actor: actorName,
        note: note.trim() || `Status updated to ${STATUS_META[selectedStatus].displayName}`,
        resolutionPhotoSource:
          selectedStatus === ComplaintStatus.RESOLVED ? resolutionFile : null,
        rejectionReason:
          selectedStatus === ComplaintStatus.REJECTED ? rejectionReason : null,
        onUploadProgress: setUploadProgress,
      });
      onSuccess(`${complaint.id} updated to ${STATUS_META[selectedStatus].displayName}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-borderLight w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-textPrimary">
              {t('dialog_update_status_title', language)}
            </h2>
            <p className="text-xs text-textSecondary mt-0.5">
              {complaint.id} — {complaint.title}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-textPrimary mb-1.5">
              {t('dialog_new_status', language)}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSelectedStatus(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    selectedStatus === st
                      ? 'bg-blueTint border-primary text-primary'
                      : 'bg-white border-borderLight text-textSecondary hover:text-textPrimary'
                  }`}
                >
                  {getStatusLocalizedName(st, language)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-textPrimary mb-1">
              {t('dialog_status_note', language)}
            </label>
            <textarea
              rows={2}
              value={note}
              disabled={isSubmitting}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Field verification or progress details..."
              className="w-full rounded-xl border border-borderLight px-3 py-2 text-sm text-textPrimary focus:outline-none focus:border-primary"
            />
          </div>

          {selectedStatus === ComplaintStatus.REJECTED && (
            <div>
              <label className="block text-xs font-semibold text-redText mb-1">
                Mandatory Rejection Reason (min 5 chars) *
              </label>
              <textarea
                rows={2}
                value={rejectionReason}
                disabled={isSubmitting}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain clearly why report cannot be actioned..."
                className="w-full rounded-xl border border-[#FECACA] px-3 py-2 text-sm text-textPrimary focus:outline-none focus:border-redText"
              />
            </div>
          )}

          {selectedStatus === ComplaintStatus.RESOLVED && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-textPrimary">
                {t('dialog_resolution_photo', language)}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => cameraInputRef.current?.click()}
                  className="h-10 rounded-xl border border-borderLight flex items-center justify-center gap-1.5 text-xs font-semibold text-textPrimary hover:bg-slateTint"
                >
                  <Camera className="w-4 h-4 text-primary" />
                  Camera
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => galleryInputRef.current?.click()}
                  className="h-10 rounded-xl border border-borderLight flex items-center justify-center gap-1.5 text-xs font-semibold text-textPrimary hover:bg-slateTint"
                >
                  <ImageIcon className="w-4 h-4 text-primary" />
                  Photo Picker
                </button>
              </div>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleSelectFile(e.target.files?.[0])}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleSelectFile(e.target.files?.[0])}
              />
              {previewUrl && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-greenText">
                    ✓ Resolution evidence photo attached (will upload to cloud storage)
                  </p>
                  <img
                    src={previewUrl}
                    alt="Resolution preview"
                    className="w-full h-32 object-cover rounded-xl border border-borderLight"
                  />
                </div>
              )}
            </div>
          )}

          {isSubmitting && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-primary">
                {uploadProgress?.label || 'Saving status update...'}
              </p>
              <div className="w-full h-1.5 rounded-full bg-slateTint overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${uploadProgress ? Math.round(getUploadFraction(uploadProgress) * 100) : 65}%`,
                  }}
                />
              </div>
            </div>
          )}

          {error && <p className="text-xs font-medium text-redText">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
            >
              {t('cancel', language)}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isRejectionInvalid}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
            >
              {isSubmitting ? 'Uploading...' : t('btn_save_update', language)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PriorityOverrideModal({
  complaint,
  language,
  actorName,
  onClose,
  onSuccess,
}: {
  complaint: Complaint;
  language: AppLanguageCode;
  actorName: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [selectedPriority, setSelectedPriority] = useState<PriorityLevel>(
    getEffectivePriority(complaint),
  );
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await overrideComplaintPriority(
        complaint,
        selectedPriority,
        actorName,
        reason.trim() || 'Officer review adjustment',
      );
      onSuccess(
        `Priority for ${complaint.id} updated to ${PRIORITY_META[selectedPriority].displayName}.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to override priority.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-borderLight w-full max-w-md p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold text-textPrimary">
              {t('dialog_override_priority_title', language)}
            </h2>
            <p className="text-xs text-textSecondary mt-0.5">
              Current Priority: {PRIORITY_META[getEffectivePriority(complaint)].displayName} (AI:{' '}
              {PRIORITY_META[complaint.suggestedPriority].displayName})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {ALL_PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedPriority(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedPriority === p
                    ? 'bg-blueTint border-primary text-primary'
                    : 'bg-white border-borderLight text-textSecondary hover:text-textPrimary'
                }`}
              >
                {getPriorityLocalizedName(p, language)}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-textPrimary mb-1">
              {t('dialog_override_reason', language)}
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ground inspection assessment..."
              className="w-full rounded-xl border border-borderLight px-3 py-2 text-sm text-textPrimary focus:outline-none focus:border-primary"
            />
          </div>

          {error && <p className="text-xs text-redText">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
            >
              {t('cancel', language)}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : t('confirm', language)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function InternalNoteModal({
  complaint,
  language,
  actorName,
  onClose,
  onSuccess,
}: {
  complaint: Complaint;
  language: AppLanguageCode;
  actorName: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [noteText, setNoteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (noteText.trim().length < 2 || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await addOfficerNote(complaint, actorName, noteText);
      onSuccess(`Internal note recorded on ${complaint.id}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save internal note.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-borderLight w-full max-w-md p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold text-textPrimary">
              {t('dialog_internal_note_title', language)}
            </h2>
            <p className="text-xs text-textSecondary mt-0.5">
              Notes added here are only visible to municipal administrators.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-textPrimary mb-1">
              {t('dialog_internal_note_label', language)}
            </label>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Inspection team notes (hidden from public tracking)..."
              className="w-full rounded-xl border border-borderLight px-3 py-2 text-sm text-textPrimary focus:outline-none focus:border-primary"
            />
          </div>
          {error && <p className="text-xs text-redText">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
            >
              {t('cancel', language)}
            </button>
            <button
              type="submit"
              disabled={isSaving || noteText.trim().length < 2}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : t('confirm', language)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DepartmentAssignModal({
  complaint,
  language,
  actorName,
  initialDept,
  onClose,
  onSuccess,
}: {
  complaint: Complaint;
  language: AppLanguageCode;
  actorName: string;
  initialDept: CivicDepartment;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [selectedDept, setSelectedDept] = useState<CivicDepartment>(initialDept);
  const [deptNote, setDeptNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await reassignComplaintDepartment(complaint, selectedDept, actorName, deptNote);
      onSuccess(`${complaint.id} assigned to ${DEPARTMENT_META[selectedDept].displayName}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign department.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-borderLight w-full max-w-md p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold text-textPrimary">
              Assign Municipal Department
            </h2>
            <p className="text-xs text-textSecondary mt-0.5">
              {complaint.id} — Current: {complaint.assignedDepartment}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAssign} className="space-y-3">
          <div className="space-y-1.5">
            {ALL_DEPARTMENTS.map((dept) => {
              const selected = selectedDept === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors ${
                    selected
                      ? 'bg-blueTint text-primary font-bold'
                      : 'bg-slateTint text-textPrimary font-medium hover:bg-[#E2E8F0]'
                  }`}
                >
                  <span>{DEPARTMENT_META[dept].displayName}</span>
                  {selected && <Check className="w-4 h-4 text-primary" />}
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-semibold text-textPrimary mb-1">
              Assignment Note (Optional)
            </label>
            <input
              type="text"
              value={deptNote}
              onChange={(e) => setDeptNote(e.target.value)}
              className="w-full h-10 rounded-xl border border-borderLight px-3 text-sm text-textPrimary focus:outline-none focus:border-primary"
            />
          </div>

          {error && <p className="text-xs text-redText">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
            >
              {t('cancel', language)}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : t('confirm', language)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CategoryOverrideModal({
  complaint,
  language,
  actorName,
  onClose,
  onSuccess,
}: {
  complaint: Complaint;
  language: AppLanguageCode;
  actorName: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [selectedCat, setSelectedCat] = useState<ComplaintCategory>(complaint.category);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await overrideComplaintCategory(complaint, selectedCat, actorName);
      onSuccess(
        `Category for ${complaint.id} updated to ${getCategoryLocalizedName(selectedCat, language)}.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-borderLight w-full max-w-md p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between">
          <h2 className="text-base font-bold text-textPrimary">Override Category</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1.5">
            {ALL_CATEGORIES.map((cat) => {
              const selected = selectedCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCat(cat)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors ${
                    selected
                      ? 'bg-blueTint text-primary font-bold'
                      : 'bg-slateTint text-textPrimary font-medium hover:bg-[#E2E8F0]'
                  }`}
                >
                  <span>{getCategoryLocalizedName(cat, language)}</span>
                  {selected && <Check className="w-4 h-4 text-primary" />}
                </button>
              );
            })}
          </div>
          {error && <p className="text-xs text-redText">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
            >
              {t('cancel', language)}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : t('confirm', language)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function UrgentQueueModal({
  urgentQueue,
  language,
  onSelectComplaint,
  onOpenPriorityQueue,
  onClose,
}: {
  urgentQueue: Complaint[];
  language: AppLanguageCode;
  onSelectComplaint: (id: string) => void;
  onOpenPriorityQueue: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-borderLight w-full max-w-md p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-textPrimary">Urgent Operational Queue</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-textSecondary hover:bg-slateTint"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {urgentQueue.length === 0 ? (
          <p className="text-xs text-textSecondary">No active urgent reports pending review.</p>
        ) : (
          <div className="space-y-2">
            {urgentQueue.slice(0, 4).map((comp) => (
              <button
                key={comp.docId || comp.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectComplaint(comp.id);
                }}
                className="w-full text-left p-2.5 rounded-xl bg-slateTint hover:bg-blueTint transition-colors space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-primary">{comp.id}</span>
                  <PriorityBadge priority={getEffectivePriority(comp)} lang={language} />
                </div>
                <p className="text-xs font-semibold text-textPrimary truncate">{comp.title}</p>
                <p className="text-[11px] text-textSecondary truncate">{comp.locality}</p>
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPriorityQueue();
            }}
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0]"
          >
            Open Priority Queue
          </button>
        </div>
      </div>
    </div>
  );
}
