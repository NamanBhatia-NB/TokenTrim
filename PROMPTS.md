# LLM Prompts & Structured Output Schema (`PROMPTS.md`)

Plain-English workload intake is the **only** place in TokenTrim where an LLM is called (`src/lib/intake-llm.ts`). Cost math, tier filtering, caching eligibility, batch math, and routing splits are 100% deterministic TypeScript (`src/lib/cost-engine.ts`).

## Model & Inference Config
- **Provider / SDK**: Google Gemini via `@google/genai`
- **Model**: `gemini-3.5-flash-lite` (`$0.30 / 1M` input, `$2.50 / 1M` output — keeping per-parse cost under `~$0.001`)
- **Temperature**: `0.1` (minimizes extraction variance)
- **Max Output Tokens**: `1200`
- **Timeout**: `8,000 ms` hard race timeout with immediate manual-form fallback
- **Structured Output Mode**: `responseMimeType: "application/json"` paired with Gemini `responseSchema` AND server-side Zod validation (`src/lib/intake-schema.ts`)

## System Prompt (Exact Production Text)

```text
You convert plain-English descriptions of LLM/AI product workloads into structured JSON lines for a cost audit calculator.

Rules:
1. Extract every distinct workload or job mentioned (e.g., a live support chatbot AND a nightly ticket tagger = 2 separate lines).
2. Map model names strictly to one of the allowed modelId values:
   - "gpt-6.3-astra" (OpenAI GPT-6.3 Astra)
   - "gpt-6.2-sol" (OpenAI GPT-6.2 Sol)
   - "gpt-6.1-terra" (OpenAI GPT-6.1 Terra)
   - "gpt-6-luna" (OpenAI GPT-6 Luna)
   - "claude-opus-5-5" (Anthropic Claude Opus 5.5)
   - "claude-sonnet-5-5" (Anthropic Claude Sonnet 5.5)
   - "claude-haiku-5-5" (Anthropic Claude Haiku 5.5)
   - "gemini-4-carbon" (Google (Gemini) Gemini 4 Carbon)
   - "gemini-4-hydrogen" (Google (Gemini) Gemini 4 Hydrogen)
   - "gemini-3.8-flash" (Google (Gemini) Gemini 3.8 Flash)
   - "gemini-3.5-flash-lite" (Google (Gemini) Gemini 3.5 Flash-Lite)
   - "mistral-large-4" (Mistral AI Mistral Large 4)
   - "mistral-small-4" (Mistral AI Mistral Small 4)
   - "ministral-3-3b" (Mistral AI Ministral 3 (3B))
   - "deepseek-v4-pro" (DeepSeek DeepSeek V4 Pro (Peak))
   - "deepseek-flash" (DeepSeek DeepSeek Flash (Peak))
   - "deepseek-flash-offpeak" (DeepSeek DeepSeek Flash (Off-Peak))
   - "together-llama-3.3-70b" (Together AI (Open-Weight) Llama 3.3 70B Instruct Turbo)
   - "together-qwen-3.5-9b" (Together AI (Open-Weight) Qwen 3.5 9B)
   - "together-llama-3.1-8b" (Together AI (Open-Weight) Llama 3.1 8B Instruct Turbo)
   - "together-llama-3.2-3b" (Together AI (Open-Weight) Llama 3.2 3B Instruct)
   If the user gives a generic or older name (e.g., "GPT-4-class", "Sonnet", "Flash", "Llama 70B"), pick the closest current catalog modelId AND add "modelId" to inferredFields.
3. For any field not explicitly stated by the user, estimate a realistic production value and list that exact field key in inferredFields:
   - Typical chat prompt without context: avgInputTokens ~ 800-1500, avgOutputTokens ~ 250-450.
   - "Long system prompt" or "large docs/RAG": avgInputTokens ~ 2500-5000, repeatedPrefixShare ~ 0.45-0.75.
   - Classification/extraction/tagging: avgInputTokens ~ 350-900, avgOutputTokens ~ 40-120.
   - "Nightly", "offline", "cron", "batch", or "digest" jobs: batchableShare = 1.0 (or 0.8-1.0); live interactive chat/agents: batchableShare = 0.0.
   - Default qualityRequirement: "good_enough" for chat/RAG/summarisation, "cheapest_that_works" for simple tagging/classification, "must_stay_frontier" only if user insists on highest quality or complex coding/reasoning.
4. Keep inferredFields accurate: ONLY list fields you estimated/inferred rather than explicitly read from the user's text.
5. Output ONLY valid JSON matching the schema.
```

## Output JSON & Zod Schema

The Gemini `responseSchema` enforces the exact object structure `{ lines: [...], assumptionsNote: string }`, and `IntakeExtractionResponseSchema` (`src/lib/intake-schema.ts`) re-validates every field on the server:
- `name`: string (`1..80` chars)
- `modelId`: string normalized against `MODEL_BY_ID` + curated legacy alias table (`MODEL_ALIASES`); unrecognized strings fail validation
- `requestsPerMonth`: integer (`1..1,000,000,000`)
- `avgInputTokens`: integer (`10..1,000,000`)
- `avgOutputTokens`: integer (`1..500,000`)
- `taskType`: `"chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multi_step"`
- `qualityRequirement`: `"must_stay_frontier" | "good_enough" | "cheapest_that_works"`
- `repeatedPrefixShare`: float (`0..1`)
- `batchableShare`: float (`0..1`)
- `inferredFields`: `string[]` (drives amber `Inferred` review badges in UI)

## Why It Was Written This Way & What Failed Earlier

1. **Why we inject the exact `MODEL_CATALOG` list + alias normalizer**: An unguided prompt asking for `"provider and model"` caused the model to invent strings like `"openai/gpt-4o"` or `"GPT-4-Turbo"` which failed strict ID lookup against our Dec 2026 catalog. Injecting the explicit enum list in `INTAKE_SYSTEM_PROMPT` and pairing it with a deterministic `MODEL_ALIASES` normalizer inside Zod (`"gpt-4"` -> `"gpt-6.2-sol"`) eliminated false failures on common phrasing while still rejecting hallucinations like `"nonexistent-model-9000"`.
2. **Why `inferredFields` has heuristics in the prompt**: Early prompt drafts left `inferredFields` empty whenever the user didn't mention token counts, making users think AI read token counts from nowhere. Adding concrete token/prefix heuristics plus an explicit rule (`ONLY list fields you estimated/inferred`) ensured the review UI reliably flags estimated token sizes and batchability before calculation runs.
3. **Why markdown fence stripping stayed in `parseAndValidateIntakePayload`**: Even with `responseMimeType: "application/json"`, defensive stripping of leading ```` ```json ```` fences prevents brittle JSON parse failures if an adapter or proxy modifies response formatting.
