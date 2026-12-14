import { z } from "zod";
import { MODEL_BY_ID } from "./models";
import type { QualityRequirement, TaskType, WorkloadLineInput } from "./types";

export const MAX_INTAKE_DESCRIPTION_CHARS = 1500;
export const MAX_WORKLOAD_LINES = 12;

export const TASK_TYPE_VALUES: [TaskType, ...TaskType[]] = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
];

export const QUALITY_VALUES: [QualityRequirement, ...QualityRequirement[]] = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
];

/**
 * Curated alias map so plain-English references to legacy/colloquial model names
 * (e.g., "GPT-4", "GPT-4o", "Claude Sonnet", "Gemini Flash") normalize deterministically
 * to verified Dec 2026 catalog SKUs, while unknown garbage IDs still fail validation.
 */
const MODEL_ALIASES: Record<string, string> = {
  "gpt-4": "gpt-6.2-sol",
  "gpt-4-class": "gpt-6.2-sol",
  "gpt-4o": "gpt-6.2-sol",
  "gpt-4-turbo": "gpt-6.3-astra",
  "gpt-4o-mini": "gpt-6-luna",
  "gpt-5": "gpt-6.2-sol",
  "gpt-5.4": "gpt-6.2-sol",
  "gpt-5.4-mini": "gpt-6.1-terra",
  "gpt-5.4-nano": "gpt-6-luna",
  "gpt-6": "gpt-6.2-sol",
  "gpt-6.3-astra": "gpt-6.3-astra",
  "gpt-6.2-sol": "gpt-6.2-sol",
  "gpt-6.1-terra": "gpt-6.1-terra",
  "gpt-6-luna": "gpt-6-luna",
  "claude-3.5-sonnet": "claude-sonnet-5-5",
  "claude-3-5-sonnet": "claude-sonnet-5-5",
  "claude-sonnet": "claude-sonnet-5-5",
  "claude-opus": "claude-opus-5-5",
  "claude-haiku": "claude-haiku-5-5",
  "claude-opus-5-5": "claude-opus-5-5",
  "claude-sonnet-5-5": "claude-sonnet-5-5",
  "claude-haiku-5-5": "claude-haiku-5-5",
  "gemini-pro": "gemini-4-carbon",
  "gemini-4-carbon": "gemini-4-carbon",
  "gemini-4-hydrogen": "gemini-4-hydrogen",
  "gemini-flash": "gemini-3.8-flash",
  "gemini-3.8-flash": "gemini-3.8-flash",
  "gemini-flash-lite": "gemini-3.5-flash-lite",
  "gemini-3.5-flash-lite": "gemini-3.5-flash-lite",
  "mistral-large": "mistral-large-4",
  "mistral-large-4": "mistral-large-4",
  "mistral-small": "mistral-small-4",
  "mistral-small-4": "mistral-small-4",
  "ministral-3-3b": "ministral-3-3b",
  "deepseek-v4-pro": "deepseek-v4-pro",
  "deepseek-chat": "deepseek-flash",
  "deepseek-reasoner": "deepseek-v4-pro",
  "deepseek-flash": "deepseek-flash",
  "deepseek-flash-offpeak": "deepseek-flash-offpeak",
  "llama-3.3-70b": "together-llama-3.3-70b",
  "llama-3.1-8b": "together-llama-3.1-8b",
  "llama-3.2-3b": "together-llama-3.2-3b",
  "qwen-3.5-9b": "together-qwen-3.5-9b",
};

export function normalizeModelId(raw: string): string | null {
  const key = raw.trim().toLowerCase();
  if (MODEL_BY_ID[key]) return key;
  const aliased = MODEL_ALIASES[key];
  if (aliased && MODEL_BY_ID[aliased]) return aliased;
  return null;
}

export const PlainEnglishRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters.")
    .max(
      MAX_INTAKE_DESCRIPTION_CHARS,
      `Description must be ${MAX_INTAKE_DESCRIPTION_CHARS} characters or fewer.`,
    ),
});

export const ExtractedWorkloadLineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  modelId: z
    .string()
    .trim()
    .transform((val, ctx) => {
      const normalized = normalizeModelId(val);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unrecognized model identifier: "${val}"`,
        });
        return z.NEVER;
      }
      return normalized;
    }),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(10).max(1_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: z.enum(TASK_TYPE_VALUES),
  qualityRequirement: z.enum(QUALITY_VALUES),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  inferredFields: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
});

export const IntakeExtractionResponseSchema = z.object({
  lines: z.array(ExtractedWorkloadLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  assumptionsNote: z.string().trim().max(500).default(""),
});

export type ValidatedIntakeExtraction = z.infer<
  typeof IntakeExtractionResponseSchema
>;

export function parseAndValidateIntakePayload(
  rawText: string,
):
  | {
      ok: true;
      lines: WorkloadLineInput[];
      assumptionsNote: string;
    }
  | {
      ok: false;
      error: string;
    } {
  let parsedJson: unknown;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    parsedJson = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: "LLM output was not valid JSON." };
  }

  const validated = IntakeExtractionResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      error: `LLM JSON failed schema validation: ${validated.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`,
    };
  }

  const lines: WorkloadLineInput[] = validated.data.lines.map((item, idx) => ({
    id: `line-${Date.now()}-${idx + 1}`,
    name: item.name,
    modelId: item.modelId,
    requestsPerMonth: item.requestsPerMonth,
    avgInputTokens: item.avgInputTokens,
    avgOutputTokens: item.avgOutputTokens,
    taskType: item.taskType,
    qualityRequirement: item.qualityRequirement,
    repeatedPrefixShare: item.repeatedPrefixShare,
    batchableShare: item.batchableShare,
    inferredFields: item.inferredFields,
  }));

  return {
    ok: true,
    lines,
    assumptionsNote: validated.data.assumptionsNote,
  };
}

export const ManualWorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  modelId: z
    .string()
    .trim()
    .refine((val) => Boolean(MODEL_BY_ID[val]), "Unknown modelId"),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(0).max(500_000),
  taskType: z.enum(TASK_TYPE_VALUES),
  qualityRequirement: z.enum(QUALITY_VALUES),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  inferredFields: z.array(z.string()).optional(),
});

export const CreateReportRequestSchema = z.object({
  lines: z.array(ManualWorkloadLineSchema).min(1).max(MAX_WORKLOAD_LINES),
});

export const LeadCaptureSchema = z.object({
  reportId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{6,24}$/, "Invalid report ID"),
  email: z.string().trim().email("Enter a valid work or personal email").max(160),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(80).optional().default(""),
  monthlySpendBand: z
    .enum(["under_500", "500_2500", "2500_10000", "over_10000", "unsure"])
    .optional()
    .default("unsure"),
  leadType: z
    .enum(["save_report", "meterline_call", "price_alert"])
    .default("save_report"),
  /** Honeypot field — must stay empty for real visitors */
  website: z.string().max(120).optional().default(""),
});
