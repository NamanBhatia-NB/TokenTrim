# Architecture (`ARCHITECTURE.md`)

## System Diagram

```mermaid
flowchart TD
    U["Visitor Browser (Next.js App + localStorage state)"]
    U -->|"1. Plain-English Workload (<=1500 chars)"| API_IN["POST /api/intake"]
    U -->|"2. Review & Edit Inferred Fields"| API_REP["POST /api/reports"]
    U -->|"3. Optional Save / Meterline Call / Alert"| API_LEAD["POST /api/leads"]
    U -->|"4. Share Link"| SHARE["GET /r/[id] + /r/[id]/opengraph-image"]

    subgraph Guardrails["Serverless Guardrails (Neon Postgres)"]
        RL["Per-IP Rate Limiter (SHA-256 hashed IP)"]
        CAP["Atomic $5.00/day LLM Budget Ledger"]
    end

    API_IN --> RL
    API_IN --> CAP
    CAP -->|"Under $5/day & 8s timeout"| GEM["Gemini 3.5 Flash-Lite (JSON Schema)"]
    GEM -->|"Zod Validation"| API_IN
    API_IN -->|"Failure / Timeout / Cap Hit"| FALLBACK["Graceful Fallback -> Manual Form"]

    API_REP --> RL
    API_REP -->|"100% Deterministic Engine"| ENGINE["cost-engine.ts + models.ts"]
    ENGINE --> DB[("Neon Postgres: reports, leads, rate_limits, llm_daily_spend")]

    API_LEAD --> RL
    API_LEAD --> DB
    API_LEAD --> RESEND["Resend Transactional Email"]

    SHARE -->|"Queries reports ONLY (no PII)"| DB
```

## Data Flow: Plain-English Input to Final Report

1. **Client Entry & Persistence (`src/components/TokenTrimApp.tsx`)**: Visitor enters a plain-English description (or toggles AI off immediately to use the manual multi-line form). Form state persists automatically in `localStorage` under `tokentrim:workload:v1`.
2. **Bounded AI Extraction (`POST /api/intake`)**:
   - Validates input length (`10–1,500` chars) via `PlainEnglishRequestSchema`.
   - Enforces per-IP rate limit (`10` calls / `15 min`) using hashed client IP in Neon `rate_limits`.
   - Atomically pre-reserves `$0.005` against the `$5.00/day` cap in `llm_daily_spend`.
   - Calls `gemini-3.5-flash-lite` with structured `responseSchema` and an `8,000 ms` timeout.
   - Reconciles actual token cost from `usageMetadata`, validates output with `IntakeExtractionResponseSchema`, and returns editable `WorkloadLineInput[]` tagged with `inferredFields`.
   - Any failure (timeout, missing key, invalid JSON, Zod error, rate limit, or `$5/day` cap) returns a fallback payload that opens the manual builder cleanly.
3. **Human Review Step (`src/components/WorkloadForm.tsx`)**: Extracted fields render with amber `Inferred` badges. No cost math executes until the user inspects/edits values and clicks **Calculate Cost Breakdown**.
4. **Deterministic Cost Calculation (`POST /api/reports` -> `src/lib/cost-engine.ts`)**:
   - Computes baseline spend, then applies five sequential non-overlapping levers on *remaining* spend: (1) Model downgrade within task quality tier, (2) Prompt caching on the *target* model (90% warm hit assumption + minimum prefix check), (3) Batch / Off-Peak discount on deferrable traffic, (4) Conservative complexity routing split, and (5) Meterline's flat 20% committed-capacity discount on residual spend.
   - Persists the anonymized `workload_json` and `analysis_json` to Neon `reports` and returns `/r/[id]`.
5. **Results, Lead Capture & Public Sharing (`src/components/ResultsView.tsx`, `src/app/r/[id]/page.tsx`)**:
   - Surfaces headline numbers, stacked lever chart, per-line Top 3 model table, and threshold-aware CTA (`>$1,000/mo` -> Meterline call; `<$50/mo` or lean -> price-drop alerts).
   - Submitting the optional lead form posts to `POST /api/leads`, saves PII in `leads`, and emails `/r/[id]` via Resend. Public route `/r/[id]` and `/r/[id]/opengraph-image` read **only** from `reports`, so email and company name never appear publicly.

## Why I Chose This Stack

- **Next.js (App Router) + TypeScript + Tailwind CSS**: Unifies frontend UI, server API routes (keeping all keys off the client bundle), SSR share pages (`/r/[id]`), and dynamic PNG generation (`next/og` `ImageResponse`) in one repo with minimal runtime JS for high mobile Lighthouse scores.
- **Neon Postgres (`@neondatabase/serverless`)**: HTTP-native serverless Postgres that avoids TCP connection exhaustion across Vercel cold starts and supports atomic `UPDATE ... WHERE estimated_cost_usd + reserve <= 5.00` budget locking.
- **Google Gemini (`gemini-3.5-flash-lite`) via `@google/genai`**: Native `responseSchema` enforcement at `$0.30 / $2.50` per 1M tokens keeps intake cost under `~$0.001` per parse.
- **Resend**: Clean TypeScript SDK with zero-setup sandbox (`onboarding@resend.dev`) and instant upgrade to custom domain DKIM/SPF.
- **Custom Tailwind/SVG Charts (No Heavy Chart Library)**: Zero extra client bundle overhead, full WCAG contrast control, and instant mobile rendering.

## How LLM Cost and Latency Are Bounded

1. **Hard `$5.00/day` Spend Ceiling**: `getConfiguredDailyCapUsd()` clamps `LLM_DAILY_CAP_USD` at `$5.00` in code. `reserveDailyLlmBudget()` performs an atomic SQL pre-check and increment *before* calling Gemini so concurrent bursts cannot overshoot `$5.00`. When hit, `/api/intake` returns HTTP `503` with a graceful fallback to the manual form.
2. **Input & Output Caps**: Intake text is capped at `1,500` characters (`MAX_INTAKE_DESCRIPTION_CHARS`), workload lines at `12`, and Gemini output at `1,200` tokens (`maxOutputTokens`).
3. **Per-IP Rate Limiting**: SHA-256 hashed IP buckets cap `/api/intake` at `10 / 15 min`, `/api/reports` at `30 / 15 min`, and `/api/leads` at `5 / 15 min`.
4. **Latency Bound**: `8,000 ms` `Promise.race` timeout ensures slow upstream calls fail over to the manual builder instead of hanging the user.

## What I'd Change to Handle 10,000 Reports a Day

At `10,000 reports/day` (~7 req/min average, ~50–100 req/min peaks):
1. **Move Rate Limiting & Budget Counters to Upstash Redis**: Replace Postgres row updates on `rate_limits` and `llm_daily_spend` with sub-millisecond Redis `INCR`/`EXPIRE` + `INCRBYFLOAT` to remove write-lock contention on hot keys.
2. **Pre-Cache Common Plain-English Intakes**: Hash normalized intake text in Redis so repeat sample prompts return cached structured extractions with `$0` LLM spend and `<10 ms` latency.
3. **Async Queue for Transactional Emails**: Enqueue Resend calls onto a lightweight background queue (Inngest / QStash) with retries so email provider latency never blocks `POST /api/leads`.
4. **Read Replicas & CDN Caching on `/r/[id]`**: Public report IDs are immutable, so setting `Cache-Control: public, s-maxage=86400, stale-while-revalidate` on `/r/[id]` and its OG PNG offloads 95%+ of viral social-share traffic to the edge CDN.
5. **Externalize Model Catalog to Versioned JSON + Webhook Price Watcher**: Decouple `MODEL_CATALOG` into a database-backed price snapshot table (`catalog_version`) so old shared reports keep historical accuracy while new price drops automatically trigger price-alert emails.
