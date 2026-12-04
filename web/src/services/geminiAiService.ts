import { getGenerativeModel, Schema, type Part } from 'firebase/ai';
import {
  type AiAnalysisResult,
  type AppLanguageCode,
  CATEGORY_META,
  categoryFromRaw,
  ComplaintCategory,
  getDefaultDepartmentForCategory,
  PRIORITY_META,
  PriorityLevel,
} from '../types/complaint';
import { getFirebaseAi } from './firebaseClient';
import { compressImageToBase64 } from './storageService';

const MODEL_NAME = 'gemini-3.8-flash';
const ANALYSIS_TIMEOUT_MS = 60_000;

const analysisSchema = Schema.object({
  properties: {
    suggestedCategory: Schema.enumString({
      enum: [
        CATEGORY_META[ComplaintCategory.ROADS].displayName,
        CATEGORY_META[ComplaintCategory.SANITATION].displayName,
        CATEGORY_META[ComplaintCategory.WATER_DRAINAGE].displayName,
        CATEGORY_META[ComplaintCategory.ELECTRICITY].displayName,
        CATEGORY_META[ComplaintCategory.PUBLIC_SPACES].displayName,
        CATEGORY_META[ComplaintCategory.OTHER].displayName,
      ],
      description: 'Canonical JanSetu civic category',
    }),
    issueTitle: Schema.string({ description: 'Concise descriptive issue title' }),
    summary: Schema.string({ description: 'Clear neutral summary of the civic report' }),
    detectedProblem: Schema.string({
      description: 'Observed defect from text and photo if clear',
    }),
    suggestedPriority: Schema.enumString({
      enum: ['Low', 'Medium', 'High', 'Critical'],
      description: 'Calibrated severity level',
    }),
    priorityReason: Schema.string({
      description: 'Explanation based on public safety and civic impact',
    }),
    safetyImplications: Schema.string({
      description: 'Identified risk to pedestrians, motorists, sanitation, or infrastructure',
    }),
    suggestedDepartment: Schema.string({ description: 'Recommended municipal department' }),
    keywords: Schema.array({
      items: Schema.string(),
      description: 'Searchable civic tags',
    }),
    possibleSafetyConcern: Schema.boolean({
      description: 'True if public safety risk is present',
    }),
    missingInformation: Schema.array({
      items: Schema.string(),
      description: 'Helpful clarifying details missing from report',
    }),
    recommendedHumanReviewAction: Schema.string({
      description: 'Next human verification step required before dispatch',
    }),
    imageUnclear: Schema.boolean({
      description: 'True if uploaded photo is blurry, dark, or ambiguous',
    }),
    uncertaintyNote: Schema.string({
      description: 'Honest uncertainty note when photo/text details are ambiguous',
    }),
    confidence: Schema.number({ description: 'Confidence score between 0.0 and 1.0' }),
  },
  optionalProperties: ['uncertaintyNote', 'missingInformation', 'keywords'],
});

export interface AnalyzeComplaintInput {
  title: string;
  description: string;
  selectedCategory: ComplaintCategory;
  locality: string;
  languageCode: AppLanguageCode;
  photoSource?: File | string | null;
}

export async function analyzeComplaintWithGemini(
  input: AnalyzeComplaintInput,
): Promise<AiAnalysisResult> {
  const ai = getFirebaseAi();
  if (!ai) {
    throw new Error('Firebase AI Logic is unavailable until Firebase configuration is set.');
  }

  const structuredModel = getGenerativeModel(
    ai,
    {
      model: MODEL_NAME,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: analysisSchema,
        temperature: 0.2,
      },
    },
    { timeout: ANALYSIS_TIMEOUT_MS },
  );

  const langInstruction =
    input.languageCode === 'hi'
      ? 'Write issueTitle, summary, detectedProblem, priorityReason, safetyImplications, missingInformation, recommendedHumanReviewAction, and uncertaintyNote in Hindi (Devanagari). Keep suggestedCategory and suggestedPriority in English enum strings.'
      : input.languageCode === 'mr'
        ? 'Write issueTitle, summary, detectedProblem, priorityReason, safetyImplications, missingInformation, recommendedHumanReviewAction, and uncertaintyNote in Marathi (Devanagari). Keep suggestedCategory and suggestedPriority in English enum strings.'
        : 'Write all text fields in clear English.';

  const hasPhoto = Boolean(input.photoSource);
  const prompt = `
You are JanSetu 2.0's City-Wide Civic Issue Triage Assistant.
Analyze the citizen complaint report (and attached photo if provided).
Rules:
- Calibrate priority conservatively:
  * Critical: immediate severe life/safety emergency (e.g., exposed live electrical cables, pressurized drinking water main flooding homes, open unguarded manhole on active road, structural collapse).
  * High: urgent public hazard (deep crater on busy road, multi-pole street darkness, sewage overflow near school/hospital).
  * Medium: standard civic defect needing scheduled municipal repair.
  * Low: minor maintenance or cosmetic repair.
- If a photo is attached and is dark, blurry, incomplete, or unrelated to civic infrastructure, set imageUnclear = true and explain honestly in uncertaintyNote. Do not fabricate visual evidence.
- Never claim official government dispatch; recommendations are strictly advisory and require human officer review.
- ${langInstruction}

Title: ${input.title.trim()}
Description: ${input.description.trim()}
Citizen Selected Category: ${CATEGORY_META[input.selectedCategory].displayName}
Locality / Landmark: ${input.locality.trim()}
Has Photo Evidence: ${hasPhoto}
  `.trim();

  const parts: Array<string | Part> = [];
  if (input.photoSource) {
    try {
      const encoded = await compressImageToBase64(input.photoSource, 1024);
      if (encoded.base64) {
        parts.push({
          inlineData: {
            data: encoded.base64,
            mimeType: encoded.mimeType,
          },
        });
      }
    } catch (err) {
      console.warn('[Gemini] Could not encode attached photo, continuing with text:', err);
    }
  }
  parts.push(prompt);

  const timeoutPromise = new Promise<never>((_, reject) => {
    window.setTimeout(() => {
      reject(new Error('AI analysis timed out after 60 seconds. Please retry.'));
    }, ANALYSIS_TIMEOUT_MS);
  });

  const response = await Promise.race([
    structuredModel.generateContent(parts),
    timeoutPromise,
  ]);

  const rawJson = response.response.text();
  if (!rawJson) {
    throw new Error('Gemini returned an empty response.');
  }

  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const suggestedCategory =
    typeof parsed.suggestedCategory === 'string' && parsed.suggestedCategory.trim()
      ? parsed.suggestedCategory
      : CATEGORY_META[input.selectedCategory].displayName;

  const mappedDept =
    typeof parsed.suggestedDepartment === 'string' && parsed.suggestedDepartment.trim()
      ? parsed.suggestedDepartment
      : getDefaultDepartmentForCategory(categoryFromRaw(suggestedCategory)).displayName;

  const keywords = Array.isArray(parsed.keywords)
    ? parsed.keywords.filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
    : [];

  const missingInformation = Array.isArray(parsed.missingInformation)
    ? parsed.missingInformation.filter(
        (m): m is string => typeof m === 'string' && m.trim().length > 0,
      )
    : [];

  const rawConf = typeof parsed.confidence === 'number' ? parsed.confidence : 0.85;

  return {
    suggestedCategory,
    issueTitle:
      typeof parsed.issueTitle === 'string' && parsed.issueTitle.trim()
        ? parsed.issueTitle
        : input.title.trim(),
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary
        : input.description.trim(),
    detectedProblem:
      typeof parsed.detectedProblem === 'string' && parsed.detectedProblem.trim()
        ? parsed.detectedProblem
        : input.title.trim(),
    suggestedPriority:
      typeof parsed.suggestedPriority === 'string' && parsed.suggestedPriority.trim()
        ? parsed.suggestedPriority
        : 'Medium',
    priorityReason:
      typeof parsed.priorityReason === 'string' && parsed.priorityReason.trim()
        ? parsed.priorityReason
        : 'Requires human officer review.',
    safetyImplications:
      typeof parsed.safetyImplications === 'string' && parsed.safetyImplications.trim()
        ? parsed.safetyImplications
        : 'Assess pedestrian and traffic impact on site.',
    suggestedDepartment: mappedDept,
    keywords: keywords.length > 0 ? keywords : [suggestedCategory],
    possibleSafetyConcern: Boolean(parsed.possibleSafetyConcern),
    missingInformation,
    recommendedHumanReviewAction:
      typeof parsed.recommendedHumanReviewAction === 'string' &&
      parsed.recommendedHumanReviewAction.trim()
        ? parsed.recommendedHumanReviewAction
        : 'Human officer review required before field dispatch',
    imageUnclear: Boolean(parsed.imageUnclear),
    uncertaintyNote: typeof parsed.uncertaintyNote === 'string' ? parsed.uncertaintyNote : '',
    confidence: Math.min(1, Math.max(0, rawConf)),
    isAiGenerated: true,
    disclaimer: 'AI-generated suggestion — requires human review',
  };
}

export async function streamCivicAssistantReply(
  question: string,
  issueContext: string,
  languageCode: AppLanguageCode,
  onChunk: (accumulatedText: string) => void,
): Promise<string> {
  const ai = getFirebaseAi();
  if (!ai) {
    throw new Error('Firebase AI Logic is unavailable until Firebase configuration is set.');
  }

  const model = getGenerativeModel(ai, {
    model: MODEL_NAME,
    generationConfig: { temperature: 0.4 },
  });

  const langName =
    languageCode === 'hi' ? 'Hindi' : languageCode === 'mr' ? 'Marathi' : 'English';

  const prompt = `
You are JanSetu 2.0's AI Civic Assistant helping citizens report urban infrastructure issues.
Respond strictly in ${langName} in 2 to 4 helpful, concise sentences.
Explain clearly what details or precautions help civic administrators evaluate the issue.
Important disclaimer constraint: Do NOT claim official municipal dispatch or guaranteed SLA times.
Report context: ${issueContext}
Citizen question: ${question.trim()}
  `.trim();

  const streamResult = await model.generateContentStream(prompt);
  let fullText = '';
  for await (const chunk of streamResult.stream) {
    const chunkText = chunk.text();
    if (chunkText) {
      fullText += chunkText;
      onChunk(fullText);
    }
  }
  return fullText.trim();
}

/**
 * Deterministic rule helper used in unit tests and offline policy validation
 * (never masks live Gemini errors in interactive UI).
 */
export function runRuleBasedCivicAnalysis(
  title: string,
  description: string,
  selectedCategory: ComplaintCategory,
  locality: string,
  languageCode: AppLanguageCode,
): AiAnalysisResult {
  const combined = `${title} ${description}`.toLowerCase();
  const detectedKeywords: string[] = [];
  let inferredCategory = selectedCategory;

  if (
    combined.includes('pothole') ||
    combined.includes('road') ||
    combined.includes('footpath') ||
    combined.includes('divider') ||
    combined.includes('गड्ढा') ||
    combined.includes('खड्डा')
  ) {
    inferredCategory = ComplaintCategory.ROADS;
    detectedKeywords.push('pothole', 'road damage', 'traffic safety');
  } else if (
    combined.includes('garbage') ||
    combined.includes('waste') ||
    combined.includes('trash') ||
    combined.includes('dump') ||
    combined.includes('कचरा')
  ) {
    inferredCategory = ComplaintCategory.SANITATION;
    detectedKeywords.push('waste accumulation', 'sanitation', 'hygiene');
  } else if (
    combined.includes('water') ||
    combined.includes('leak') ||
    combined.includes('pipe') ||
    combined.includes('drain') ||
    combined.includes('waterlogging') ||
    combined.includes('पाणी') ||
    combined.includes('पानी') ||
    combined.includes('नाला')
  ) {
    inferredCategory = ComplaintCategory.WATER_DRAINAGE;
    detectedKeywords.push('water drainage', 'pipeline', 'waterlogging');
  } else if (
    combined.includes('light') ||
    combined.includes('wire') ||
    combined.includes('electric') ||
    combined.includes('pole') ||
    combined.includes('बिजली') ||
    combined.includes('वीज')
  ) {
    inferredCategory = ComplaintCategory.ELECTRICITY;
    detectedKeywords.push('streetlight', 'electrical infrastructure', 'night safety');
  } else if (
    combined.includes('park') ||
    combined.includes('bench') ||
    combined.includes('toilet') ||
    combined.includes('उद्यान') ||
    combined.includes('स्वच्छतागृह')
  ) {
    inferredCategory = ComplaintCategory.PUBLIC_SPACES;
    detectedKeywords.push('public space', 'park maintenance', 'facility');
  } else {
    detectedKeywords.push('civic issue');
  }

  const safetyKeywords = [
    'accident',
    'injury',
    'danger',
    'hazard',
    'open manhole',
    'live wire',
    'sparking',
    'collapse',
    'flooding',
    'school',
    'hospital',
    'children',
    'दुर्घटना',
    'धोका',
    'खतरा',
  ];
  const hasSafetyConcern = safetyKeywords.some((kw) => combined.includes(kw));

  let suggestedPriority = PriorityLevel.MEDIUM;
  if (
    hasSafetyConcern &&
    (combined.includes('live wire') ||
      combined.includes('open manhole') ||
      combined.includes('collapse'))
  ) {
    suggestedPriority = PriorityLevel.CRITICAL;
  } else if (
    hasSafetyConcern ||
    combined.includes('deep') ||
    combined.includes('overflowing')
  ) {
    suggestedPriority = PriorityLevel.HIGH;
  } else if (combined.includes('minor') || combined.includes('flickering')) {
    suggestedPriority = PriorityLevel.LOW;
  }

  const catMeta = CATEGORY_META[inferredCategory];
  const department = getDefaultDepartmentForCategory(inferredCategory).displayName;

  let summary: string;
  let reason: string;
  if (languageCode === 'hi') {
    summary = `${locality} में ${title} की समस्या दर्ज की गई।`;
    reason = hasSafetyConcern
      ? 'सार्वजनिक सुरक्षा जोखिम के आधार पर उच्च प्राथमिकता की सिफारिश।'
      : 'नागरिक सुविधा प्रभाव के आधार पर मध्यम प्राथमिकता अनुशंसित।';
  } else if (languageCode === 'mr') {
    summary = `${locality} परिसरात ${title} बाबत तक्रार नोंदवली आहे.`;
    reason = hasSafetyConcern
      ? 'सार्वजनिक सुरक्षिततेचा धोका लक्षात घेऊन उच्च प्राधान्य शिफारस.'
      : 'दैनंदिन नागरी गैरसोयीमुळे मध्यम प्राधान्य शिफारस.';
  } else {
    summary = `Reported ${title} impacting ${locality}.`;
    reason = hasSafetyConcern
      ? 'Elevated priority recommended due to potential safety hazard.'
      : 'Standard departmental review recommended.';
  }

  return {
    suggestedCategory: catMeta.displayName,
    issueTitle: title.trim() || catMeta.displayName,
    summary,
    detectedProblem: catMeta.subcategories[0] ?? title,
    suggestedPriority: PRIORITY_META[suggestedPriority].displayName,
    priorityReason: reason,
    safetyImplications: hasSafetyConcern
      ? 'Potential risk to commuters or pedestrians.'
      : 'Low immediate physical risk.',
    suggestedDepartment: department,
    keywords: detectedKeywords,
    possibleSafetyConcern: hasSafetyConcern,
    missingInformation: [],
    recommendedHumanReviewAction: 'Officer verification required before assignment',
    imageUnclear: false,
    uncertaintyNote: '',
    confidence: 0.85,
    isAiGenerated: false,
    disclaimer: 'Advisory rule summary (offline)',
  };
}
