# Development & Engineering Log (`DEVLOG.md`)

Chronological log of major technical choices, bugs caught, and architecture milestones for **TokenTrim by Meterline**.

## 2026-12-17 — Architecture, Cost Engine & Full-Stack Implementation

### 1. Live 2026 Pricing & Catalog Verification
- Verified current December 2026 API rates directly against official documentation rather than relying on outdated 2024/2025 pricing:
  - **OpenAI**: `gpt-6.3-astra` (`$8/$40`), `gpt-6.2-sol` (`$2/$10`), `gpt-6.1-terra` (`$1/$5`), `gpt-6-luna` (`$0.10/$0.50`).
  - **Anthropic**: `claude-opus-5-5` (`$4/$20`), `claude-sonnet-5-5` (`$2/$10`), `claude-haiku-5-5` (`$0.10/$0.50` <=100K) with 1.25x 5m cache write and 0.05x–0.10x cache read rates.
  - **Google Gemini**: `gemini-4-carbon` (`$4/$20`), `gemini-4-hydrogen` (`$1.50/$7.50`), `gemini-3.8-flash` (`$0.75/$3.75` intro through Dec 31, 2026), `gemini-3.5-flash-lite` (`$0.30/$2.50`), plus 4,096-token implicit cache threshold on Gemini 4.
  - **Mistral**: `mistral-large-4` (`$0.70/$2.10` with 64-token cache blocks), `mistral-small-4` (`$0.15/$0.60`, no caching listed), `ministral-3-3b` (`$0.10/$0.10`).
  - **DeepSeek**: Consolidated two-endpoint catalog (`deepseek-v4-pro` `$1.32/$3.96` Peak, `deepseek-flash` `$0.30/$1.20` Peak, and 50% Off-Peak UTC scheduling).
  - **Together AI (Hosted Open-Weight)**: `Llama 3.3 70B` (`$1.04/$1.04`), `Qwen 3.5 9B` (`$0.17/$0.25`), `Llama 3.1 8B` (`$0.18/$0.18`), `Llama 3.2 3B` (`$0.06/$0.06`).

### 2. Avoiding Double-Counting & Unsound Auto-Recommendations
- Built `analyzeWorkloadLine` in `src/lib/cost-engine.ts` as a strict telescoping waterfall:
  1. Model downgrade (filtered by per-task quality tier and 24/7 SLA flag)
  2. Prompt caching evaluated *strictly on the post-downgrade target model* (with 90% warm hit assumption and `minCachePrefixTokens` gating)
  3. Batch / Off-Peak pricing on remaining spend
  4. Complexity routing split (`0%` when `cheapest_that_works` already downgraded 100% of traffic)
  5. Meterline 20% committed capacity applied only to residual spend
- Caught an important domain flaw during modeling: allowing synchronous chat (`batchableShare = 0`) to auto-downgrade onto `deepseek-flash-offpeak` would imply 50% off during Peak US/APAC hours when DeepSeek charges full Peak rate. Added `requiresOffPeakWindow` guard to exclude it unless `batchableShare >= 0.999`.

### 3. Intake Schema Normalization & Serverless Budget Safety
- Built `parseAndValidateIntakePayload` (`src/lib/intake-schema.ts`) using Zod + a deterministic legacy alias dictionary (`"gpt-4"` -> `"gpt-6.2-sol"`), plus defensive markdown-fence stripping before `JSON.parse`.
- Implemented atomic SQL budget pre-reservation in `src/lib/guardrails.ts` (`reserveDailyLlmBudget`) capped strictly at `<= $5.00/day` in code regardless of env overrides, backed by Neon Postgres so concurrent serverless cold starts cannot race past the daily ceiling.

### 4. Verification Fixes
- Fixed a TypeScript destructuring bug in `tests/cost-engine.test.ts` where a breakdown output object (`LineCostBreakdown`) was accidentally spread into a subsequent `analyzeWorkloadLine` call instead of a raw `WorkloadLineInput`. Replaced with explicit input objects verifying OpenAI's `1,024`-token prefix threshold and Together AI's `$0` caching rule.
- Switched `eslint.config.mjs` to Next 16's native flat config exports (`eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`) after ESLint 10 failed looking for `@eslint/eslintrc`.
- Replaced `useEffect` `localStorage` state hydration with React 19's `useSyncExternalStore` in `src/components/TokenTrimApp.tsx` to eliminate cascading renders flagged by `react-hooks/set-state-in-effect`.
- Aligned Step 1 (`targetModel`) selection in `src/lib/cost-engine.ts` to rank qualifying models by post-caching/batch monthly spend (matching `topThreeOptions[0]`) and clamped `afterDowngradeCost` to `currentMonthlyCost` so pure cache/batch switches never show negative bars while preserving exact telescoping sums.
