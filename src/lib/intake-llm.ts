import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { MODEL_CATALOG } from "./models";
import {
  INTAKE_MODEL_ID,
  INTAKE_RESERVE_USD,
  reconcileDailyLlmBudget,
  reserveDailyLlmBudget,
} from "./guardrails";
import {
  QUALITY_VALUES,
  TASK_TYPE_VALUES,
  parseAndValidateIntakePayload,
} from "./intake-schema";
import type { WorkloadLineInput } from "./types";

const INTAKE_TIMEOUT_MS = 8000;

export const INTAKE_SYSTEM_PROMPT = `You convert plain-English descriptions of LLM/AI product workloads into structured JSON lines for a cost audit calculator.

Rules:
1. Extract every distinct workload or job mentioned (e.g., a live support chatbot AND a nightly ticket tagger = 2 separate lines).
2. Map model names strictly to one of the allowed modelId values:
${MODEL_CATALOG.map((m) => `   - "${m.id}" (${m.providerLabel} ${m.displayName})`).join("\n")}
   If the user gives a generic or older name (e.g., "GPT-4-class", "Sonnet", "Flash", "Llama 70B"), pick the closest current catalog modelId AND add "modelId" to inferredFields.
3. For any field not explicitly stated by the user, estimate a realistic production value and list that exact field key in inferredFields:
   - Typical chat prompt without context: avgInputTokens ~ 800-1500, avgOutputTokens ~ 250-450.
   - "Long system prompt" or "large docs/RAG": avgInputTokens ~ 2500-5000, repeatedPrefixShare ~ 0.45-0.75.
   - Classification/extraction/tagging: avgInputTokens ~ 350-900, avgOutputTokens ~ 40-120.
   - "Nightly", "offline", "cron", "batch", or "digest" jobs: batchableShare = 1.0 (or 0.8-1.0); live interactive chat/agents: batchableShare = 0.0.
   - Default qualityRequirement: "good_enough" for chat/RAG/summarisation, "cheapest_that_works" for simple tagging/classification, "must_stay_frontier" only if user insists on highest quality or complex coding/reasoning.
4. Keep inferredFields accurate: ONLY list fields you estimated/inferred rather than explicitly read from the user's text.
5. Output ONLY valid JSON matching the schema.`;

const INTAKE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    lines: {
      type: Type.ARRAY,
      description: "Extracted workload lines",
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: "Short descriptive name for this workload line",
          },
          modelId: {
            type: Type.STRING,
            description: "Exact modelId from allowed catalog list",
          },
          requestsPerMonth: {
            type: Type.INTEGER,
            description: "Estimated monthly API requests",
          },
          avgInputTokens: {
            type: Type.INTEGER,
            description: "Average input tokens per request",
          },
          avgOutputTokens: {
            type: Type.INTEGER,
            description: "Average output tokens per request",
          },
          taskType: {
            type: Type.STRING,
            enum: [...TASK_TYPE_VALUES],
          },
          qualityRequirement: {
            type: Type.STRING,
            enum: [...QUALITY_VALUES],
          },
          repeatedPrefixShare: {
            type: Type.NUMBER,
            description: "0.0 to 1.0 share of input tokens that repeat across requests",
          },
          batchableShare: {
            type: Type.NUMBER,
            description: "0.0 to 1.0 share of requests that can wait up to 24 hours",
          },
          inferredFields: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "Names of fields above whose values were inferred rather than explicitly stated",
          },
        },
        required: [
          "name",
          "modelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "batchableShare",
          "inferredFields",
        ],
      },
    },
    assumptionsNote: {
      type: Type.STRING,
      description: "Brief 1-sentence summary of key assumptions made",
    },
  },
  required: ["lines", "assumptionsNote"],
};

export type IntakeFallbackReason =
  | "ai_disabled"
  | "missing_api_key"
  | "daily_budget_exhausted"
  | "rate_limited"
  | "timeout"
  | "invalid_llm_output"
  | "upstream_error";

export type IntakeExtractionResult =
  | {
      ok: true;
      lines: WorkloadLineInput[];
      assumptionsNote: string;
      modelUsed: string;
    }
  | {
      ok: false;
      fallback: true;
      reason: IntakeFallbackReason;
      message: string;
    };

export async function extractWorkloadWithGemini(
  description: string,
): Promise<IntakeExtractionResult> {
  if (process.env.DISABLE_AI_INTAKE?.trim().toLowerCase() === "true") {
    return {
      ok: false,
      fallback: true,
      reason: "ai_disabled",
      message:
        "AI intake is turned off. Switched to manual workload builder — calculations are 100% deterministic.",
    };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      fallback: true,
      reason: "missing_api_key",
      message:
        "AI intake is not configured on this server. Fill in your workload below manually.",
    };
  }

  const budget = await reserveDailyLlmBudget(INTAKE_RESERVE_USD);
  if (!budget.allowed) {
    return {
      ok: false,
      fallback: true,
      reason: "daily_budget_exhausted",
      message: `Daily AI intake safety cap ($${budget.capUsd.toFixed(2)}/day) reached. Switched to manual workload builder — all cost calculations run without AI.`,
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(
      () => reject(new Error("INTAKE_TIMEOUT")),
      INTAKE_TIMEOUT_MS,
    );
  });

  try {
    const candidateModels = [
      INTAKE_MODEL_ID,
      "gemini-3.1-flash-lite",
      "gemini-2.5-flash-lite",
    ];
    let modelUsed = INTAKE_MODEL_ID;
    let lastError: unknown = null;

    const callAllModels = async () => {
      for (const candidate of candidateModels) {
        try {
          modelUsed = candidate;
          return await ai.models.generateContent({
            model: candidate,
            contents: description,
            config: {
              systemInstruction: INTAKE_SYSTEM_PROMPT,
              temperature: 0.1,
              maxOutputTokens: 1200,
              responseMimeType: "application/json",
              responseSchema: INTAKE_RESPONSE_SCHEMA,
            },
          });
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          // Only fall over to backup flash-lite model on transient 503/429 availability spikes
          if (!msg.includes("503") && !msg.includes("UNAVAILABLE") && !msg.includes("429")) {
            throw err;
          }
        }
      }
      throw lastError ?? new Error("All intake models unavailable");
    };

    const response = await Promise.race([callAllModels(), timeoutPromise]);

    const inputTokens = response.usageMetadata?.promptTokenCount ?? 450;
    const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 350;
    await reconcileDailyLlmBudget({
      reservedUsd: INTAKE_RESERVE_USD,
      actualInputTokens: inputTokens,
      actualOutputTokens: outputTokens,
    });

    const rawText = response.text ?? "";
    const parsed = parseAndValidateIntakePayload(rawText);
    if (!parsed.ok) {
      return {
        ok: false,
        fallback: true,
        reason: "invalid_llm_output",
        message:
          "AI intake returned an incomplete structure, so we opened the manual form instead.",
      };
    }

    return {
      ok: true,
      lines: parsed.lines,
      assumptionsNote: parsed.assumptionsNote,
      modelUsed,
    };
  } catch (err) {
    // Refund pre-reserved budget if request failed prior to completion
    await reconcileDailyLlmBudget({
      reservedUsd: INTAKE_RESERVE_USD,
      actualInputTokens: 0,
      actualOutputTokens: 0,
    }).catch(() => undefined);

    if (err instanceof Error && err.message === "INTAKE_TIMEOUT") {
      return {
        ok: false,
        fallback: true,
        reason: "timeout",
        message:
          "AI intake timed out after 8 seconds. Switched to the manual workload builder.",
      };
    }

    return {
      ok: false,
      fallback: true,
      reason: "upstream_error",
      message:
        "AI intake could not reach the model provider. Switched to the manual workload builder.",
    };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
