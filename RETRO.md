# Retrospective (`RETRO.md`)

## 1. The Hardest Bug I Hit and How I Found It

The trickiest issue was a subtle pricing-tie and SLA bug inside `analyzeWorkloadLine` in `src/lib/cost-engine.ts`, paired with a tooling break when ESLint 10 met Next.js 16.5.3. While auditing why a synchronous customer support workload (`batchableShare = 0`) could theoretically get downgraded to `deepseek-flash-offpeak` (`$0.15 / $0.60`), I realized the initial cost-sorting function evaluated models purely on list rate without checking deployment constraints or cache-adjusted tie-breakers. That meant a live 24/7 chatbot could get recommended an Off-Peak-only pricing schedule that only applies outside 01:00–04:00 and 06:00–10:00 UTC weekdays, or pick a model without prompt caching (`mistral-small-4`) on an identical list-rate tie over a model with 90%+ cache discounts.

I suspected the issue when reviewing DeepSeek's Peak vs. Off-Peak documentation, tested synchronous vs. deferrable lines in `tests/cost-engine.test.ts`, and tried filtering purely on `batchDiscount`. What cleanly fixed it was adding `requiresOffPeakWindow?: boolean` to `ModelPricing`, filtering out off-peak-only SKUs from Step 1 unless `batchableShare >= 0.999`, and breaking list-cost ties within `$0.01` using post-caching/batch effective cost. Simultaneously, when `npm run lint` crashed with `ERR_MODULE_NOT_FOUND: @eslint/eslintrc`, inspecting `node_modules/eslint-config-next/package.json` revealed Next 16 exports native ESLint flat config arrays directly via `eslint-config-next/core-web-vitals`, letting us drop `@eslint/eslintrc` completely.

## 2. A Decision I Reversed During the Week

Mid-build I reversed my initial decision to track per-IP rate limits and the `$5.00/day` LLM spend ceiling using an in-memory JavaScript `Map` paired with a planned Redis add-on. Initially, keeping rate limits in memory looked attractive because it avoided adding another external service or latency hop before calling Gemini. However, once I thought through how Vercel serverless functions actually behave under cold starts and horizontal bursts, an in-memory `Map` resets on every container recycle—meaning an attacker hitting concurrent lambdas could blow past `10 requests / 15 min` and potentially breach the hard `$5.00/day` Gemini spend cap.

I considered adding Upstash Redis, which would have required provisioning yet another account and secret key. Instead, I reversed course and moved both `rate_limits` and `llm_daily_spend` directly into **Neon Postgres** (which we already needed for `reports` and `leads`) using atomic SQL (`INSERT ... ON CONFLICT DO UPDATE` and a guarded `UPDATE ... WHERE estimated_cost_usd + reserve <= cap`). That gave us strict concurrency-safe enforcement of the `$5.00/day` limit across serverless workers with zero extra vendor dependencies, while retaining an automatic in-memory fallback solely when `DATABASE_URL` is absent in local unit tests.

## 3. How My Intake Prompt Evolved

An early version of the plain-English intake prompt broke on the exact example input from the brief: `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."` Three concrete failures surfaced during prompt testing and schema design:
1. Because the prompt did not list exact allowed catalog slugs, the model emitted `"gpt-4-class"` or `"openai/gpt-4o"`, which failed strict `MODEL_BY_ID` lookup.
2. When `"long system prompt"` lacked explicit token numbers, the model guessed `avgInputTokens: 2500` and `repeatedPrefixShare: 0.6` but returned `inferredFields: []`, hiding the fact that those numbers were pure estimates rather than user-provided facts.
3. Occasionally structured JSON adapters wrapped responses in ```` ```json ```` markdown fences, causing raw `JSON.parse` to throw and kick users to an empty fallback.

I fixed all three in `src/lib/intake-llm.ts` and `src/lib/intake-schema.ts`: I injected all 21 catalog `modelId` identifiers directly into `INTAKE_SYSTEM_PROMPT`, added a curated `MODEL_ALIASES` normalizer inside Zod for common phrases like `"gpt-4-class"` -> `"gpt-6.2-sol"`, added explicit token/prefix heuristics paired with a mandatory rule to log every estimated key in `inferredFields`, and stripped code fences before `JSON.parse` while keeping unknown hallucinations rejected so the manual fallback stays proven in tests.

## 4. How I Used AI Coding Tools

I used Antigravity's coding assistant throughout implementation to accelerate Next.js App Router scaffolding, Tailwind UI markup, Vitest boilerplate, and Markdown drafting. Using AI for repetitive UI forms, API handler skeletons, and test-case expansion let me deliver all six MVP features, dynamic `next/og` PNG cards, and CI configuration within a compressed final sprint.

However, there were three critical boundaries where I explicitly refused to trust AI output without live verification:
1. **Current December 2026 Model Pricing & Availability**: Model weights and cached pricing tables change constantly, so I verified every single rate against live provider documentation rather than relying on stale training memory. One concrete catch: initial assumptions treated Groq as a self-serve Llama pricing source and expected `deepseek-chat` / `deepseek-reasoner` on DeepSeek's API. Live pricing lookups caught that Groq moved Llama 3.1/3.3 to custom Enterprise quotes and DeepSeek consolidated to `deepseek-v4-pro` and `deepseek-flash` with Peak/Off-Peak UTC schedules—so I switched the hosted open-weight tier to **Together AI** and modeled DeepSeek's real Peak/Off-Peak structure accurately.
2. **Non-Double-Counting Waterfall Math**: I manually checked every sequential equation and verified `sum(levers) === currentMonthlyCost - afterRoutingCost` in Vitest.
3. **Budget-Cap Concurrency**: I audited the Postgres atomic pre-reservation query (`WHERE estimated_cost_usd + reserve <= cap`) rather than trusting naive read-then-write code.

## 5. Self-Ratings (1–10)

- **Discipline (8/10):** I worked on all 6 days provided to me but I didnt give equal number of hours everyday and I could have done better in terms of time management.
- **Code Quality (9/10):** Strict TypeScript across domain types, Zod validation, cleanly separated pure cost engine from Next.js routes, zero duplicated math paths, and 15 automated tests verifying edge cases and invariants.
- **Design Sense (8/10):** Clean high-contrast typographic hierarchy with tabular numerals, explicit amber `Inferred` review badges, lightweight custom stacked bar charts without heavy JS dependencies, and social-ready `next/og` share cards.
- **Problem-Solving (9/10):** Resolved serverless concurrency gaps on the `$5/day` LLM ceiling with atomic Postgres reservations, blocked invalid off-peak SLA downgrades, and built clean manual fallbacks for every AI failure mode.
- **Product Thinking (8/10):** Designed around trust and honesty—preventing double-counted discounts, refusing to invent savings on lean stacks (`<$50/mo`), stripping PII from public URLs, and pairing GTM/unit economics with real founder buyer triggers.
