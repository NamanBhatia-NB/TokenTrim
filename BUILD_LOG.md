
# Build Log (`BUILD_LOG.md`)

## Day 1 — 2026-12-12
**Hours worked:** 5
**Shipped today:** Established the TokenTrim project foundation. Set up the Next.js App Router, TypeScript, Tailwind CSS, package configuration, development scripts, environment variable template, and Git ignore rules. Defined the initial application structure and researched the LLM cost optimization problem, target users, and required provider coverage.
**Learned:** A useful LLM cost optimizer needs to compare models based on both pricing and task suitability rather than simply recommending the cheapest available model.
**Stuck on:** Determining how to represent different providers, model quality tiers, caching support, and batch pricing in one consistent data structure.
**Tomorrow:** Build the provider model catalog, define shared workload types, and implement the deterministic cost calculation engine.

## Day 2 — 2026-12-13
**Hours worked:** 6
**Shipped today:** Implemented the initial model catalog covering OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI. Added shared TypeScript types, model quality tiers, provider pricing information, and the deterministic cost engine. Implemented the sequential savings calculation covering model downgrade, prompt caching, batch processing, complexity routing, and Meterline committed-capacity savings. Added initial cost-engine tests.
**Learned:** Applying savings sequentially to the remaining spend prevents double-counting and produces more defensible cost estimates. Model recommendations also need to respect workload requirements and provider-specific pricing limitations.
**Stuck on:** Handling different prompt caching thresholds, unsupported caching models, and batch or off-peak restrictions without producing unrealistic recommendations.
**Tomorrow:** Implement Gemini-powered plain-English workload extraction with strict schema validation and a reliable manual fallback.

## Day 3 — 2026-12-14
**Hours worked:** 3
**Shipped today:** Added the plain-English workload intake using Google's Gemini API. Implemented structured extraction, Zod-based response validation, model alias normalization, inferred-field tracking, input validation, and fallback handling for invalid responses or unavailable AI services. Added tests for valid extraction, malformed JSON, markdown-wrapped responses, and invalid model identifiers.
**Learned:** AI-generated workload estimates should remain editable and visibly distinguish inferred values from user-provided information. Deterministic calculations should not depend on the LLM returning perfectly formatted output.
**Stuck on:** Handling ambiguous workload descriptions, inaccurate inferred token estimates, and malformed structured responses without interrupting the user workflow.
**Tomorrow:** Build the interactive workload editor, calculation flow, results dashboard, and savings visualization.

## Day 4 — 2026-12-15
**Hours worked:** 6
**Shipped today:** Built the main TokenTrim interface and interactive workload workflow. Added plain-English intake and manual workload entry, editable multi-line workload forms, inferred-field indicators, persistent client-side workload state, results presentation, model recommendations, and a stacked savings visualization. Connected the frontend to the deterministic cost calculation workflow.
**Learned:** Separating workload extraction, user review, and deterministic calculation makes the application easier to understand and prevents unverified AI estimates from silently driving financial recommendations.
**Stuck on:** Connecting the frontend workflow to persistent report storage and designing shareable reports without exposing personal information.
**Tomorrow:** Implement Neon Postgres persistence, API routes, server-side guardrails, email capture, and public report sharing.

## Day 5 — 2026-12-16
**Hours worked:** 7
**Shipped today:** Implemented Neon Postgres integration and report persistence. Added report, lead, rate-limit, and daily LLM spend handling; API routes for intake, reports, leads, and health checks; hashed-IP rate limiting; and atomic daily LLM budget reservation. Added Resend email integration, report ID generation, public PII-stripped report pages, and dynamic Open Graph image generation for shareable reports.
**Learned:** In-memory rate limits and spending counters are unreliable in serverless environments because instances can restart or execute concurrently. Atomic database operations provide stronger protection against exceeding configured limits.
**Stuck on:** Verifying concurrency-sensitive budget enforcement, ensuring public report pages expose no lead information, and completing end-to-end checks across the application.
**Tomorrow:** Finalize tests, fix integration and lint issues, verify the production build, configure CI, and complete technical and business documentation.

## Day 6 — 2026-12-17
**Hours worked:** 8
**Shipped today:** Completed the application hardening and verification work. Refined the cost engine to prevent invalid off-peak recommendations and savings calculation inconsistencies. Added guardrail tests and completed the 15-test Vitest suite. Fixed ESLint and React state-management issues, added GitHub Actions CI configuration, and finalized engineering and product documentation covering architecture, pricing sources, model tiers, prompts, testing, unit economics, metrics, go-to-market strategy, and retrospective decisions.
**Learned:** Correctness requires more than accurate model prices: recommendations must respect real workload constraints, savings must telescope without double-counting, and serverless budget enforcement must remain safe under concurrent requests.
**Stuck on:** Nothing
**Tomorrow:** Nothing
