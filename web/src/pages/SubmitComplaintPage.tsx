import React, { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Mic,
  MicOff,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import {
  AiAnalysisCard,
  DuplicateAlertCard,
} from '../components/CommonUi';
import {
  JanSetuMapPicker,
  LocationSource,
} from '../components/JanSetuMapPicker';
import { t } from '../localization/translations';
import {
  analyzeComplaintWithGemini,
  streamCivicAssistantReply,
} from '../services/geminiAiService';
import { findPossibleDuplicates } from '../services/issueClusterEngine';
import { submitComplaint } from '../services/repository';
import type { PendingPhotoAttachment } from '../services/storageService';
import {
  type AiAnalysisResult,
  ALL_CATEGORIES,
  CATEGORY_META,
  categoryFromRaw,
  type Complaint,
  ComplaintCategory,
  getCategoryLocalizedName,
  getUploadFraction,
  PRIORITY_META,
  priorityFromRaw,
  type UploadProgress,
} from '../types/complaint';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function SubmitComplaintPage() {
  const { language, complaints, clusters } = useJanSetu();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialCatParam = searchParams.get('category');
  const initialCategory = initialCatParam
    ? categoryFromRaw(initialCatParam)
    : ComplaintCategory.ROADS;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<ComplaintCategory>(initialCategory);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(
    CATEGORY_META[initialCategory].subcategories[0] ?? '',
  );
  const [locality, setLocality] = useState('');
  const [ward, setWard] = useState('');
  const [citizenContact, setCitizenContact] = useState('');
  const [attachments, setAttachments] = useState<PendingPhotoAttachment[]>([]);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationSource, setLocationSource] = useState<LocationSource>(
    LocationSource.UNSET,
  );

  const [titleError, setTitleError] = useState<string | null>(null);
  const [descError, setDescError] = useState<string | null>(null);
  const [localityError, setLocalityError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] =
    useState<AiAnalysisResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [assistantAnswer, setAssistantAnswer] = useState('');
  const [isStreamingAssistant, setIsStreamingAssistant] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);

  const completedStep = useMemo(() => {
    if (aiAnalysisResult) return 5;
    if (locality.trim().length >= 2) return 4;
    if (description.trim().length >= 10) return 3;
    if (title.trim().length >= 3) return 2;
    return 1;
  }, [aiAnalysisResult, locality, description, title]);

  const duplicateSuggestions = useMemo(() => {
    if (title.trim().length < 3 && locality.trim().length < 2) return [];
    return findPossibleDuplicates({
      existingComplaints: complaints,
      title,
      description,
      category: selectedCategory,
      locality,
      latitude,
      longitude,
      photoUris: attachments.map((a) => a.remoteUrl || a.previewUrl),
    });
  }, [
    complaints,
    title,
    description,
    selectedCategory,
    locality,
    latitude,
    longitude,
    attachments,
  ]);

  function handleCategoryChange(cat: ComplaintCategory) {
    setSelectedCategory(cat);
    setSelectedSubcategory(CATEGORY_META[cat].subcategories[0] ?? '');
  }

  function handleFilesSelected(files: FileList | null) {
    if (!files) return;
    const next: PendingPhotoAttachment[] = [];
    for (let i = 0; i < files.length; i++) {
      if (attachments.length + next.length >= 4) break;
      const f = files[i];
      next.push({
        id: crypto.randomUUID(),
        file: f,
        previewUrl: URL.createObjectURL(f),
      });
    }
    if (next.length > 0) {
      setAttachments((prev) => [...prev, ...next].slice(0, 4));
    }
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  }

  function toggleVoiceDictation() {
    if (isListeningVoice && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningVoice(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setAiError('Voice dictation is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang =
      language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setDescription((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
        setDescError(null);
      }
    };
    recognition.onerror = () => setIsListeningVoice(false);
    recognition.onend = () => setIsListeningVoice(false);

    recognitionRef.current = recognition;
    setIsListeningVoice(true);
    recognition.start();
  }

  async function handleRunAiAnalysis() {
    if (!title.trim() && !description.trim() && attachments.length === 0) {
      setAiError('Enter an issue title, description, or attach a photo first.');
      return;
    }

    setIsAnalyzingAi(true);
    setAiError(null);
    try {
      const firstPhoto = attachments[0];
      const result = await analyzeComplaintWithGemini({
        title: title.trim() || 'Civic Issue',
        description: description.trim() || title.trim(),
        selectedCategory,
        locality: locality.trim() || 'City Area',
        languageCode: language,
        photoSource: firstPhoto ? firstPhoto.file ?? firstPhoto.previewUrl : null,
      });
      setAiAnalysisResult(result);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Gemini analysis failed. Please verify Firebase AI Logic & App Check.',
      );
    } finally {
      setIsAnalyzingAi(false);
    }
  }

  async function handleAskAssistant() {
    const q = assistantQuestion.trim();
    if (!q || isStreamingAssistant) return;

    setIsStreamingAssistant(true);
    setAssistantError(null);
    setAssistantAnswer('');

    const issueContext = `Title: ${title || 'Not specified'}; Category: ${CATEGORY_META[selectedCategory].displayName}; Locality: ${locality || 'Not specified'}; Description: ${description || 'Not specified'}`;

    try {
      await streamCivicAssistantReply(q, issueContext, language, (text) => {
        setAssistantAnswer(text);
      });
    } catch (err) {
      setAssistantError(
        err instanceof Error ? err.message : 'Unable to reach JanSetu AI assistant.',
      );
    } finally {
      setIsStreamingAssistant(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    let hasErr = false;
    if (title.trim().length < 3) {
      setTitleError(t('error_title_required', language));
      hasErr = true;
    }
    if (description.trim().length < 10) {
      setDescError(t('error_desc_required', language));
      hasErr = true;
    }
    if (locality.trim().length < 2) {
      setLocalityError(t('error_location_required', language));
      hasErr = true;
    }
    if (hasErr) return;

    setIsSubmitting(true);
    setUploadProgress(null);

    try {
      const created = await submitComplaint({
        title,
        description,
        category: selectedCategory,
        subcategory: selectedSubcategory,
        locality,
        ward,
        latitude,
        longitude,
        attachments,
        citizenContact: citizenContact.trim() || null,
        aiAnalysis: aiAnalysisResult,
        existingComplaints: complaints,
        existingClusters: clusters,
        onUploadProgress: (p) => setUploadProgress(p),
      });
      setSubmittedComplaint(created);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to submit complaint.',
      );
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  }

  const subcategories = CATEGORY_META[selectedCategory].subcategories;

  return (
    <div data-testid="submit_complaint_screen" className="pb-10">
      {/* Sticky Sub-Header */}
      <div className="bg-white border-b border-borderLight px-4 h-14 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-textPrimary hover:bg-slateTint"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold text-textPrimary">
          {t('report_heading', language)}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4">
        <p className="text-xs text-textSecondary">{t('report_subheading', language)}</p>

        {/* 5-Step Progress Indicator */}
        <div className="jansetu-card p-3 flex items-center justify-between gap-2">
          {[1, 2, 3, 4, 5].map((stepNum, idx) => {
            const done = stepNum <= completedStep;
            return (
              <React.Fragment key={stepNum}>
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    done
                      ? 'bg-primary text-white'
                      : 'bg-slateTint text-textSecondary border border-borderLight'
                  }`}
                >
                  {stepNum < completedStep ? <Check className="w-3.5 h-3.5" /> : stepNum}
                </div>
                {idx < 4 && (
                  <div
                    className={`flex-1 h-0.5 ${
                      stepNum < completedStep ? 'bg-primary' : 'bg-borderLight'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* 1. Photo Evidence Card */}
        <section className="jansetu-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-textPrimary">
              1. {t('photo_label', language)}
            </label>
            <span className="text-[11px] font-semibold text-textSecondary">
              {attachments.length}/4
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={attachments.length >= 4}
              onClick={() => cameraInputRef.current?.click()}
              data-testid="btn_take_photo"
              className="h-11 rounded-xl bg-blueTint border border-[#D0E1FD] text-primary text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E1ECFF] disabled:opacity-50 transition-colors"
            >
              <Camera className="w-4 h-4" />
              <span>Camera Photo</span>
            </button>

            <button
              type="button"
              disabled={attachments.length >= 4}
              onClick={() => fileInputRef.current?.click()}
              data-testid="btn_pick_photo"
              className="h-11 rounded-xl bg-white border border-borderLight text-textPrimary text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slateTint disabled:opacity-50 transition-colors"
            >
              <ImagePlus className="w-4 h-4 text-textSecondary" />
              <span>{t('btn_select_photo', language)}</span>
            </button>
          </div>

          {attachments.length > 0 && (
            <div className="flex gap-2.5 overflow-x-auto pt-1">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative w-[86px] h-[86px] shrink-0 rounded-xl overflow-hidden border border-borderLight bg-slateTint"
                >
                  <img
                    src={att.previewUrl}
                    alt="Attachment preview"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={t('remove_photo', language)}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-darkNavy/80 text-white flex items-center justify-center hover:bg-redText"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Category & Subcategory */}
        <section className="jansetu-card p-4 space-y-3">
          <label className="block text-sm font-bold text-textPrimary">
            2. {t('category_label', language)}
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((cat) => {
              const selected = cat === selectedCategory;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    selected
                      ? 'bg-primary border-primary text-white'
                      : 'bg-white border-borderLight text-textSecondary hover:text-textPrimary'
                  }`}
                >
                  {getCategoryLocalizedName(cat, language)}
                </button>
              );
            })}
          </div>

          {subcategories.length > 0 && (
            <div className="pt-1">
              <p className="text-[11px] font-bold text-textSecondary mb-1.5">
                Sub-category
              </p>
              <div className="flex flex-wrap gap-1.5">
                {subcategories.map((sub) => {
                  const active = selectedSubcategory === sub;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSelectedSubcategory(sub)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-blueTint border-primary/40 text-primary font-bold'
                          : 'bg-slateTint border-transparent text-textSecondary hover:text-textPrimary'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 3. Issue Title & Description + Voice Dictation */}
        <section className="jansetu-card p-4 space-y-3.5">
          <div>
            <label
              htmlFor="complaint-title"
              className="block text-sm font-bold text-textPrimary mb-1.5"
            >
              3. {t('title_label', language)}
            </label>
            <input
              id="complaint-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleError(null);
              }}
              placeholder={t('title_hint', language)}
              data-testid="input_complaint_title"
              className="w-full h-11 px-3.5 rounded-xl border border-borderLight bg-white text-sm text-textPrimary placeholder:text-textSecondary focus:outline-none focus:border-primary"
            />
            {titleError && (
              <p className="text-xs text-redText mt-1">{titleError}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="complaint-desc"
                className="text-sm font-bold text-textPrimary"
              >
                {t('description_label', language)}
              </label>
              <button
                type="button"
                onClick={toggleVoiceDictation}
                data-testid="btn_voice_dictation"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  isListeningVoice
                    ? 'bg-redTint text-redText'
                    : 'bg-blueTint text-primary hover:bg-[#DCE7FE]'
                }`}
              >
                {isListeningVoice ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" />
                    <span>Listening...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>Voice Dictate</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              id="complaint-desc"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setDescError(null);
              }}
              placeholder={t('description_hint', language)}
              data-testid="input_complaint_desc"
              className="w-full p-3.5 rounded-xl border border-borderLight bg-white text-sm text-textPrimary placeholder:text-textSecondary focus:outline-none focus:border-primary resize-y"
            />
            {descError && <p className="text-xs text-redText mt-1">{descError}</p>}
          </div>
        </section>

        {/* 4. Location, Ward & Map Picker */}
        <section className="jansetu-card p-4 space-y-3.5">
          <h3 className="text-sm font-bold text-textPrimary">
            4. {t('location_label', language)}
          </h3>

          <JanSetuMapPicker
            locality={locality}
            ward={ward}
            latitude={latitude}
            longitude={longitude}
            locationSource={locationSource}
            onLocationPicked={(loc, w, lat, lng, src) => {
              setLocality(loc);
              setWard(w);
              setLatitude(lat);
              setLongitude(lng);
              setLocationSource(src);
              setLocalityError(null);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="complaint-locality"
                className="block text-xs font-bold text-textSecondary mb-1"
              >
                {t('location_label', language)}
              </label>
              <input
                id="complaint-locality"
                type="text"
                value={locality}
                onChange={(e) => {
                  setLocality(e.target.value);
                  setLocalityError(null);
                }}
                placeholder={t('location_hint', language)}
                data-testid="input_complaint_locality"
                className="w-full h-11 px-3 rounded-xl border border-borderLight bg-white text-sm text-textPrimary placeholder:text-textSecondary focus:outline-none focus:border-primary"
              />
              {localityError && (
                <p className="text-xs text-redText mt-1">{localityError}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="complaint-ward"
                className="block text-xs font-bold text-textSecondary mb-1"
              >
                {t('ward_label', language)}
              </label>
              <input
                id="complaint-ward"
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                placeholder={t('ward_hint', language)}
                data-testid="input_complaint_ward"
                className="w-full h-11 px-3 rounded-xl border border-borderLight bg-white text-sm text-textPrimary placeholder:text-textSecondary focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="complaint-contact"
              className="block text-xs font-bold text-textSecondary mb-1"
            >
              {t('contact_label', language)}
            </label>
            <input
              id="complaint-contact"
              type="text"
              value={citizenContact}
              onChange={(e) => setCitizenContact(e.target.value)}
              placeholder={t('contact_hint', language)}
              data-testid="input_complaint_contact"
              className="w-full h-11 px-3 rounded-xl border border-borderLight bg-white text-sm text-textPrimary placeholder:text-textSecondary focus:outline-none focus:border-primary"
            />
            <p className="text-[11px] text-textSecondary mt-1">
              {t('contact_privacy_note', language)}
            </p>
          </div>
        </section>

        {/* 5. AI Civic Intelligence & Assistant */}
        <section className="jansetu-card p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-bold text-textPrimary">
                5. {t('ai_panel_title', language)}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={isAnalyzingAi}
              data-testid="btn_run_ai_analysis"
              className="px-3.5 py-2 rounded-xl bg-blueTint border border-[#D0E1FD] text-primary text-xs font-bold hover:bg-[#DCE7FE] disabled:opacity-60 transition-colors flex items-center gap-1.5"
            >
              {isAnalyzingAi ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span>{t('btn_analyzing', language)}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('btn_analyze_ai', language)}</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <div className="p-2.5 rounded-xl bg-redTint border border-[#FECACA] text-xs text-redText">
              {aiError}
            </div>
          )}

          {aiAnalysisResult && (
            <AiAnalysisCard
              aiAnalysis={aiAnalysisResult}
              lang={language}
              duplicateSuggestions={duplicateSuggestions}
              onInspectDuplicate={(id) => navigate(`/complaint/${id}`)}
              onApplyCategory={(cat) => handleCategoryChange(cat)}
            />
          )}

          <DuplicateAlertCard
            duplicates={duplicateSuggestions}
            lang={language}
            onInspect={(id) => navigate(`/complaint/${id}`)}
          />

          <hr className="border-borderLight" />

          {/* Streaming Q&A */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={assistantQuestion}
                onChange={(e) => setAssistantQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAskAssistant();
                  }
                }}
                placeholder={t('ai_chat_placeholder', language)}
                data-testid="input_ai_assistant_question"
                className="flex-1 h-10 px-3 rounded-xl border border-borderLight bg-white text-xs text-textPrimary placeholder:text-textSecondary focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleAskAssistant}
                disabled={isStreamingAssistant || !assistantQuestion.trim()}
                data-testid="btn_ask_ai_assistant"
                className="px-3.5 h-10 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#1E4AC0] disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('ai_chat_send', language)}</span>
              </button>
            </div>

            {assistantError && (
              <p className="text-xs text-redText">{assistantError}</p>
            )}

            {(assistantAnswer || isStreamingAssistant) && (
              <div className="p-3 rounded-xl bg-blueTint/60 border border-[#D0E1FD] text-xs text-textPrimary leading-relaxed">
                {assistantAnswer || 'Thinking...'}
              </div>
            )}
          </div>
        </section>

        {isSubmitting && (
          <div className="jansetu-card p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-primary">
              <span>{uploadProgress?.label || t('submitting', language)}</span>
              {uploadProgress && (
                <span>{Math.round(getUploadFraction(uploadProgress) * 100)}%</span>
              )}
            </div>
            <div className="w-full h-2 rounded-full bg-slateTint overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: uploadProgress
                    ? `${Math.round(getUploadFraction(uploadProgress) * 100)}%`
                    : '65%',
                }}
              />
            </div>
          </div>
        )}

        {submitError && (
          <div className="p-3 rounded-xl bg-redTint border border-[#FECACA] text-xs text-redText">
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          data-testid="btn_submit_complaint"
          className="w-full h-12 rounded-xl bg-primary text-white font-bold text-sm hover:bg-[#1E4AC0] disabled:opacity-60 transition-colors"
        >
          {isSubmitting ? t('submitting', language) : t('btn_submit_complaint', language)}
        </button>
      </form>

      {/* Submission Success Modal */}
      {submittedComplaint && (
        <div className="fixed inset-0 z-50 bg-darkNavy/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-borderLight p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-greenTint text-greenText flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-textPrimary">
                {t('submit_success_title', language)}
              </h2>
              <p className="text-xs text-textSecondary mt-1">
                {t('submit_success_msg', language)}
              </p>
            </div>

            <div className="rounded-xl bg-slateTint border border-borderLight p-3 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-textSecondary">Tracking ID</span>
                <span className="font-bold text-deepBlue">{submittedComplaint.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-textSecondary">Category</span>
                <span className="font-semibold text-textPrimary">
                  {getCategoryLocalizedName(submittedComplaint.category, language)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-textSecondary">Priority</span>
                <span className="font-semibold text-textPrimary">
                  {
                    PRIORITY_META[
                      priorityFromRaw(submittedComplaint.suggestedPriority)
                    ].displayName
                  }
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate(`/complaint/${submittedComplaint.id}`)}
                className="h-11 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0]"
              >
                {t('btn_view_complaint', language)}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/track/${submittedComplaint.id}`)}
                className="h-11 rounded-xl border border-borderLight text-textPrimary text-xs font-semibold hover:bg-slateTint"
              >
                {t('btn_track_publicly', language)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
