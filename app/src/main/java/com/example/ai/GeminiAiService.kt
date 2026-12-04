package com.example.ai

import android.graphics.Bitmap
import android.util.Log
import com.example.model.AiAnalysisResult
import com.example.model.ComplaintCategory
import com.example.model.PriorityLevel
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.mapNotNull
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

object GeminiAiService {
    private const val TAG = "GeminiAiService"
    private const val MODEL_NAME = "gemini-3.8-flash"

    private val analysisSchema = Schema.obj(
        properties = mapOf(
            "suggestedCategory" to Schema.enumeration(
                values = listOf(
                    ComplaintCategory.ROADS.displayName,
                    ComplaintCategory.SANITATION.displayName,
                    ComplaintCategory.WATER_DRAINAGE.displayName,
                    ComplaintCategory.ELECTRICITY.displayName,
                    ComplaintCategory.PUBLIC_SPACES.displayName,
                    ComplaintCategory.OTHER.displayName
                ),
                description = "Canonical JanSetu civic category"
            ),
            "issueTitle" to Schema.string(description = "Concise descriptive issue title"),
            "summary" to Schema.string(description = "Clear neutral summary of the civic report"),
            "detectedProblem" to Schema.string(description = "Observed defect from text and photo if clear"),
            "suggestedPriority" to Schema.enumeration(
                values = listOf("Low", "Medium", "High", "Critical"),
                description = "Calibrated severity level"
            ),
            "priorityReason" to Schema.string(description = "Explanation based on public safety and civic impact"),
            "safetyImplications" to Schema.string(description = "Identified risk to pedestrians, motorists, sanitation, or infrastructure"),
            "suggestedDepartment" to Schema.string(description = "Recommended municipal department"),
            "keywords" to Schema.array(items = Schema.string(), description = "Searchable civic tags"),
            "possibleSafetyConcern" to Schema.boolean(description = "True if public safety risk is present"),
            "missingInformation" to Schema.array(items = Schema.string(), description = "Helpful clarifying details missing from report"),
            "recommendedHumanReviewAction" to Schema.string(description = "Next human verification step required before dispatch"),
            "imageUnclear" to Schema.boolean(description = "True if uploaded photo is blurry, dark, or ambiguous"),
            "uncertaintyNote" to Schema.string(description = "Honest uncertainty note when photo/text details are ambiguous"),
            "confidence" to Schema.double(description = "Confidence score between 0.0 and 1.0")
        ),
        optionalProperties = listOf("uncertaintyNote", "missingInformation", "keywords")
    )

    private val structuredModel by lazy {
        Firebase.ai.generativeModel(
            modelName = MODEL_NAME,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = analysisSchema
                temperature = 0.2f
            }
        )
    }

    private val conversationalModel by lazy {
        Firebase.ai.generativeModel(
            modelName = MODEL_NAME,
            generationConfig = generationConfig {
                temperature = 0.4f
            }
        )
    }

    suspend fun analyzeComplaint(
        title: String,
        description: String,
        selectedCategory: ComplaintCategory,
        locality: String,
        languageCode: String = "en",
        photoBitmap: Bitmap? = null
    ): Result<AiAnalysisResult> = withContext(Dispatchers.IO) {
        val langInstruction = when (languageCode) {
            "hi" -> "Write issueTitle, summary, detectedProblem, priorityReason, safetyImplications, missingInformation, recommendedHumanReviewAction, and uncertaintyNote in Hindi (Devanagari). Keep suggestedCategory and suggestedPriority in English enum strings."
            "mr" -> "Write issueTitle, summary, detectedProblem, priorityReason, safetyImplications, missingInformation, recommendedHumanReviewAction, and uncertaintyNote in Marathi (Devanagari). Keep suggestedCategory and suggestedPriority in English enum strings."
            else -> "Write all text fields in clear English."
        }

        val prompt = """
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
            - $langInstruction

            Title: ${title.trim()}
            Description: ${description.trim()}
            Citizen Selected Category: ${selectedCategory.displayName}
            Locality / Landmark: ${locality.trim()}
            Has Photo Evidence: ${photoBitmap != null}
        """.trimIndent()

        val scaledBitmap = photoBitmap?.let { scaleBitmapForGemini(it) }

        try {
            val response = withTimeout(60_000L) {
                if (scaledBitmap != null) {
                    structuredModel.generateContent(
                        content {
                            image(scaledBitmap)
                            text(prompt)
                        }
                    )
                } else {
                    structuredModel.generateContent(prompt)
                }
            }

            val rawJson = response.text
                ?: throw IllegalStateException("Gemini returned an empty response.")

            val parsed = JSONObject(rawJson)
            val keywords = mutableListOf<String>()
            parsed.optJSONArray("keywords")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optString(i).takeIf { it.isNotBlank() }?.let { keywords.add(it) }
                }
            }

            val missingInfo = mutableListOf<String>()
            parsed.optJSONArray("missingInformation")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optString(i).takeIf { it.isNotBlank() }?.let { missingInfo.add(it) }
                }
            }

            val suggestedCategory = parsed.optString("suggestedCategory", selectedCategory.displayName)
            val mappedDepartment = parsed.optString(
                "suggestedDepartment",
                ComplaintCategory.fromRaw(suggestedCategory).defaultDepartment().displayName
            )

            val result = AiAnalysisResult(
                suggestedCategory = suggestedCategory,
                issueTitle = parsed.optString("issueTitle", title.trim()),
                summary = parsed.optString("summary", description.trim()),
                detectedProblem = parsed.optString("detectedProblem", title.trim()),
                suggestedPriority = parsed.optString("suggestedPriority", "Medium"),
                priorityReason = parsed.optString("priorityReason", "Requires human officer review."),
                safetyImplications = parsed.optString("safetyImplications", "Assess pedestrian and traffic impact on site."),
                suggestedDepartment = mappedDepartment,
                keywords = if (keywords.isNotEmpty()) keywords else listOf(suggestedCategory),
                possibleSafetyConcern = parsed.optBoolean("possibleSafetyConcern", false),
                missingInformation = missingInfo,
                recommendedHumanReviewAction = parsed.optString(
                    "recommendedHumanReviewAction",
                    "Human officer review required before field dispatch"
                ),
                imageUnclear = parsed.optBoolean("imageUnclear", false),
                uncertaintyNote = parsed.optString("uncertaintyNote", ""),
                confidence = parsed.optDouble("confidence", 0.85).toFloat().coerceIn(0f, 1f),
                isAiGenerated = true,
                disclaimer = "AI-generated suggestion — requires human review"
            )
            Result.success(result)
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Gemini complaint analysis timed out after 60s", e)
            Result.failure(IllegalStateException("AI analysis timed out after 60 seconds. Please retry.", e))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Firebase AI Logic analysis failed", e)
            Result.failure(e)
        }
    }

    /**
     * Streams multilingual Q&A responses inside the AI Civic Assistant card using Firebase AI Logic.
     */
    fun streamAssistantReply(
        question: String,
        issueContext: String,
        languageCode: String
    ): Flow<String> {
        val langName = when (languageCode) {
            "hi" -> "Hindi"
            "mr" -> "Marathi"
            else -> "English"
        }
        val prompt = """
            You are JanSetu 2.0's AI Civic Assistant helping citizens report urban infrastructure issues.
            Respond strictly in $langName in 2 to 4 helpful, concise sentences.
            Explain clearly what details or precautions help civic administrators evaluate the issue.
            Important disclaimer constraint: Do NOT claim official municipal dispatch or guaranteed SLA times.
            Report context: $issueContext
            Citizen question: ${question.trim()}
        """.trimIndent()

        return conversationalModel.generateContentStream(prompt)
            .mapNotNull { chunk -> chunk.text }
            .catch { error ->
                if (error is CancellationException) throw error
                Log.e(TAG, "Streaming AI assistant error", error)
                throw error
            }
            .flowOn(Dispatchers.IO)
    }

    private fun scaleBitmapForGemini(bitmap: Bitmap): Bitmap {
        val maxDimension = 1024
        val width = bitmap.width
        val height = bitmap.height
        if (width <= maxDimension && height <= maxDimension) return bitmap
        val ratio = width.toFloat() / height.toFloat()
        val (targetW, targetH) = if (width >= height) {
            maxDimension to (maxDimension / ratio).toInt().coerceAtLeast(1)
        } else {
            (maxDimension * ratio).toInt().coerceAtLeast(1) to maxDimension
        }
        return Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
    }

    /**
     * Deterministic helper for unit testing and strict rule checks (never masks live Gemini errors in UI).
     */
    fun runRuleBasedCivicAnalysis(
        title: String,
        description: String,
        selectedCategory: ComplaintCategory,
        locality: String,
        languageCode: String
    ): AiAnalysisResult {
        val combinedText = "$title $description".lowercase()
        val detectedKeywords = mutableListOf<String>()
        var inferredCategory = selectedCategory

        when {
            combinedText.contains("pothole") || combinedText.contains("road") || combinedText.contains("footpath") ||
                combinedText.contains("divider") || combinedText.contains("गड्ढा") || combinedText.contains("खड्डा") -> {
                inferredCategory = ComplaintCategory.ROADS
                detectedKeywords.addAll(listOf("pothole", "road damage", "traffic safety"))
            }
            combinedText.contains("garbage") || combinedText.contains("waste") || combinedText.contains("trash") ||
                combinedText.contains("dump") || combinedText.contains("कचरा") -> {
                inferredCategory = ComplaintCategory.SANITATION
                detectedKeywords.addAll(listOf("waste accumulation", "sanitation", "hygiene"))
            }
            combinedText.contains("water") || combinedText.contains("leak") || combinedText.contains("pipe") ||
                combinedText.contains("drain") || combinedText.contains("waterlogging") ||
                combinedText.contains("पाणी") || combinedText.contains("पानी") || combinedText.contains("नाला") -> {
                inferredCategory = ComplaintCategory.WATER_DRAINAGE
                detectedKeywords.addAll(listOf("water drainage", "pipeline", "waterlogging"))
            }
            combinedText.contains("light") || combinedText.contains("wire") || combinedText.contains("electric") ||
                combinedText.contains("pole") || combinedText.contains("बिजली") || combinedText.contains("वीज") -> {
                inferredCategory = ComplaintCategory.ELECTRICITY
                detectedKeywords.addAll(listOf("streetlight", "electrical infrastructure", "night safety"))
            }
            combinedText.contains("park") || combinedText.contains("bench") || combinedText.contains("toilet") ||
                combinedText.contains("उद्यान") || combinedText.contains("स्वच्छतागृह") -> {
                inferredCategory = ComplaintCategory.PUBLIC_SPACES
                detectedKeywords.addAll(listOf("public space", "park maintenance", "facility"))
            }
            else -> detectedKeywords.add("civic issue")
        }

        val safetyKeywords = listOf(
            "accident", "injury", "danger", "hazard", "open manhole", "live wire", "sparking",
            "collapse", "flooding", "school", "hospital", "children", "दुर्घटना", "धोका", "खतरा"
        )
        val hasSafetyConcern = safetyKeywords.any { combinedText.contains(it) }

        val suggestedPriority = when {
            hasSafetyConcern && (combinedText.contains("live wire") || combinedText.contains("open manhole") || combinedText.contains("collapse")) ->
                PriorityLevel.CRITICAL
            hasSafetyConcern || combinedText.contains("deep") || combinedText.contains("overflowing") ->
                PriorityLevel.HIGH
            combinedText.contains("minor") || combinedText.contains("flickering") ->
                PriorityLevel.LOW
            else -> PriorityLevel.MEDIUM
        }

        val department = inferredCategory.defaultDepartment().displayName
        val (summary, reason) = when (languageCode) {
            "hi" -> Pair(
                "$locality में $title की समस्या दर्ज की गई।",
                if (hasSafetyConcern) "सार्वजनिक सुरक्षा जोखिम के आधार पर उच्च प्राथमिकता की सिफारिश।" else "नागरिक सुविधा प्रभाव के आधार पर मध्यम प्राथमिकता अनुशंसित।"
            )
            "mr" -> Pair(
                "$locality परिसरात $title बाबत तक्रार नोंदवली आहे.",
                if (hasSafetyConcern) "सार्वजनिक सुरक्षिततेचा धोका लक्षात घेऊन उच्च प्राधान्य शिफारस." else "दैनंदिन नागरी गैरसोयीमुळे मध्यम प्राधान्य शिफारस."
            )
            else -> Pair(
                "Reported $title impacting $locality.",
                if (hasSafetyConcern) "Elevated priority recommended due to potential safety hazard." else "Standard departmental review recommended."
            )
        }

        return AiAnalysisResult(
            suggestedCategory = inferredCategory.displayName,
            issueTitle = title.ifBlank { inferredCategory.displayName },
            summary = summary,
            detectedProblem = inferredCategory.subcategories.firstOrNull() ?: title,
            suggestedPriority = suggestedPriority.displayName,
            priorityReason = reason,
            safetyImplications = if (hasSafetyConcern) "Potential risk to commuters or pedestrians." else "Low immediate physical risk.",
            suggestedDepartment = department,
            keywords = detectedKeywords,
            possibleSafetyConcern = hasSafetyConcern,
            missingInformation = emptyList(),
            recommendedHumanReviewAction = "Officer verification required before assignment",
            confidence = 0.85f,
            isAiGenerated = false,
            disclaimer = "Advisory rule summary (offline)"
        )
    }
}
