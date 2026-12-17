# Automated Test Suite (`TESTS.md`)

TokenTrim ships **15 automated Vitest tests** across **3 test files**, covering deterministic cost math, non-double-counting invariants, catalog completeness, Zod LLM schema validation, and abuse-protection / `$5.00/day` cap enforcement.

## How to Run Tests

```bash
npm test
```

To run the full CI suite locally (type-check, ESLint, Vitest, and Next.js production build):

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Test Inventory

### 1. `tests/cost-engine.test.ts` (8 tests — Cost Engine & Model Matrix)
1. **`calculates exact baseline monthly spend from published per-1M token prices`**: Verifies raw monthly list cost math (`40k × 2,000 in + 500 out` on `gpt-6.3-astra` = `$1,440.00/mo`).
2. **`covers all 6 required providers with flagship, mid, and smallest models`**: Asserts `MODEL_CATALOG` contains OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI, each with `flagship`, `mid`, and `smallest` tiers.
3. **`respects quality requirement and excludes unsuitable tiny models from code generation`**: Confirms `must_stay_frontier` restricts targets to `frontier` tier and `cheapest_that_works` excludes `unsuitable` 3B models (`together-llama-3.2-3b`, `ministral-3-3b`) on `code_generation`.
4. **`enforces provider minimum prefix threshold and skips unsupported caching`**: Verifies `750` prefix tokens on `gpt-6-luna` (`<1,024` threshold) yield `$0` caching savings, `1,500` tokens (`>=1,024`) unlock positive caching savings, and models without prefix caching (`together-llama-3.2-3b`) always yield `$0`.
5. **`never double-counts levers: sequential waterfall equals exact total savings`**: Proves `downgradeSavings + cachingSavings + batchSavings + routingSavings === currentMonthlyCost - afterRoutingCost`, caching is never computed on a replaced model, and total savings never reach `>=100%`.
6. **`applies zero routing savings when cheapest_that_works already selects smallest tier`**: Ensures Step 4 complexity routing adds `$0` when Step 1 already moved 100% of traffic to the smallest qualifying tier.
7. **`does not recommend off-peak-only DeepSeek SKUs to 24/7 synchronous workloads`**: Verifies synchronous traffic (`batchableShare = 0`) is never downgraded onto an Off-Peak-only rate schedule.
8. **`applies Meterline 20% discount only on residual spend and classifies high vs lean tiers honestly`**: Verifies `committedCapacityMonthlySavings === selfServeMonthlySpend * 0.20`, high-savings classification (`>=$1,000/mo`), and honest `already_efficient` handling (`$0` invented savings on a lean 3B stack).

### 2. `tests/intake-validation.test.ts` (4 tests — AI Intake Schema & Fallback)
9. **`parses valid LLM JSON, normalizes legacy GPT-4 alias, and preserves inferred fields`**: Tests `parseAndValidateIntakePayload` mapping `"gpt-4"` -> `"gpt-6.2-sol"` and preserving `inferredFields` badges.
10. **`strips markdown code fences before parsing LLM JSON`**: Ensures wrapped ```` ```json ... ``` ```` outputs still parse and pass Zod validation.
11. **`rejects malformed or truncated JSON so caller falls back to manual form`**: Tests truncated JSON input returning `{ ok: false }` for clean manual fallback.
12. **`rejects unknown modelId or out-of-range numbers against strict Zod schema`**: Confirms unrecognized `modelId`, negative `requestsPerMonth`, and `repeatedPrefixShare > 1` are strictly rejected.

### 3. `tests/guardrails.test.ts` (3 tests — Abuse Protection & $5/Day Spend Cap)
13. **`clamps daily LLM budget cap at $5.00 even if env var is set higher`**: Verifies `HARD_DAILY_LLM_CAP_USD = 5.0` cannot be exceeded via environment misconfiguration.
14. **`blocks intake once the daily $5.00 budget ceiling is reached`**: Verifies `reserveDailyLlmBudget` denies subsequent requests once `$5.00` has been reserved for the UTC day.
15. **`enforces max input length on intake and validates lead capture payloads`**: Verifies `1,500`-char input length limit on `PlainEnglishRequestSchema` and full email/honeypot validation on `LeadCaptureSchema`.
