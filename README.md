# TokenTrim by Meterline — LLM Cost Optimizer

**TokenTrim** is a free, zero-login LLM cost audit web app built for engineering leads and technical founders whose monthly AI API bills are growing faster than product revenue. Visitors describe their workload in plain English (or enter lines manually), review AI-inferred token estimates before any math runs, and immediately see deterministic savings across model downgrades, prompt caching, batch/off-peak pricing, complexity routing, and Meterline's 20% committed capacity—complete with a PII-stripped public share link and dynamic Open Graph card.

- **Live Deployed URL:** https://aitokentrim.vercel.app/
- **GitHub Repository:** https://github.com/NamanBhatia-NB/TokenTrim/
- **Demo Walkthrough Video:** https://www.loom.com/share/570e4efd4a974cdf98433dfec04b2515

---

## Screenshots

### 1. Plain-English Intake & Review Step (with Inferred Badges)
![Plain-English Intake and Review Step](docs/screenshots/01-intake-review.png)

### 2. Cost Audit Results & Stacked Lever Chart
![Cost Audit Results and Stacked Lever Chart](docs/screenshots/02-results-dashboard.png)

### 3. Per-Line Breakdown & Top 3 Model Comparison
![Per-Line Breakdown and Top 3 Model Comparison](docs/screenshots/03-line-comparison.png)

### 4. Public Shareable Report & Dynamic OG Preview (`/r/[id]`)
![Public Shareable Report and Open Graph Preview](docs/screenshots/04-share-og.png)

---

## Quick Start

### 1. Prerequisites
- Node.js `>= 20` (tested on `v24.18.0`)
- A free [Neon Postgres](https://neon.tech) database (`DATABASE_URL`)
- A [Google Gemini API key](https://aistudio.google.com) (`GEMINI_API_KEY`)
- A [Resend](https://resend.com) API key (`RESEND_API_KEY`)

### 2. Install & Run Locally

```bash
npm install
cp .env.example .env.local
# Fill in DATABASE_URL, GEMINI_API_KEY, RESEND_API_KEY, RATE_LIMIT_SALT, NEXT_PUBLIC_APP_URL
npm run dev
```

Open `http://localhost:3000`. Database tables (`reports`, `leads`, `rate_limits`, `llm_daily_spend`) auto-create idempotently on first request. You can also test deterministic calculations with AI turned completely off via the UI toggle or `DISABLE_AI_INTAKE=true`.

### 3. Environment Variables

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | Neon Postgres connection string for reports, leads, rate limits, and `$5/day` spend ledger |
| `GEMINI_API_KEY` | Yes* | Server-side key for `gemini-3.5-flash-lite` plain-English intake (*manual mode works without it) |
| `RESEND_API_KEY` | Yes | Transactional email delivery for saved report links |
| `RESEND_FROM_EMAIL` | No | Sender address (defaults to `TokenTrim by Meterline <onboarding@resend.dev>`) |
| `RATE_LIMIT_SALT` | Yes | Secret salt for one-way SHA-256 IP hashing in `rate_limits` |
| `LLM_DAILY_CAP_USD` | No | Daily spend ceiling in USD (hard-clamped in code at max `$5.00`) |
| `DISABLE_AI_INTAKE` | No | Set `"true"` to force deterministic manual-only mode |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical public URL used in emailed links and Open Graph metadata |

### 4. Verify Tests, Lint, Type-Check & Build

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### 5. Deploy to Vercel

1. Push the repository to GitHub (`main` branch).
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js**).
3. Add the environment variables above in Vercel Project Settings -> Environment Variables (setting `NEXT_PUBLIC_APP_URL` to your `https://your-app.vercel.app` URL).
4. Deploy and verify `/api/health`, `/`, and `/r/[id]/opengraph-image`.

---

## Decisions (5 Key Trade-Offs)

1. **Sequential Non-Overlapping Waterfall vs. Independent Lever Estimates**: Many calculators estimate *"save 70% on downgrade, 90% on caching, 50% on batch"* off the original spend and accidentally suggest >100% savings. I chose a strict sequential waterfall (`downgrade -> caching on target model -> batch on remaining -> routing -> Meterline 20% on residual`), trading slightly smaller headline numbers for mathematically sound, CFO-defensible output.
2. **Postgres-Backed Atomic `$5/Day` Budget & Rate Limits vs. In-Memory or Redis**: In-memory counters reset on serverless cold starts, while adding Redis requires extra vendor credentials. Putting `rate_limits` and `llm_daily_spend` inside Neon Postgres with atomic SQL `WHERE estimated_cost_usd + reserve <= 5.00` prevents concurrent budget overruns with zero extra infrastructure, easily migrating to Redis above ~5,000 reports/day.
3. **Custom Tailwind/SVG Stacked Charts vs. Recharts/Chart.js**: Pulling a client charting library adds ~50–120 KB of hydrated JS to mobile loads. A pure React/Tailwind stacked proportion bar and ARIA progressbar breakdown keeps mobile Lighthouse Performance high while rendering crisp tabular numerals cleanly on any screen width.
4. **Blocking Off-Peak DeepSeek & Tiny 3B Models from Fragile Workloads vs. Raw Cost Sorting**: Pure lowest-price sorting would suggest `Llama 3.2 3B` for multi-step agents or `DeepSeek Flash Off-Peak` for 24/7 synchronous chat. Adding explicit `unsuitable` task-tier floors (`MODEL_TIERS.md`) and `requiresOffPeakWindow` guards keeps recommendations production-safe at the expense of showing slightly higher minimum prices on hard tasks.
5. **Together AI Open-Weight SKUs vs. Self-Reported Groq Llama Rates**: Checking live December 2026 pricing showed Groq moved `Llama 3.1 8B` and `Llama 3.3 70B` to custom Enterprise "Contact Sales" pricing. Rather than inventing stale prices, I selected Together AI's published serverless open-weight rate card (`Llama 3.3 70B`, `Qwen 3.5 9B`, `Llama 3.1 8B`, `Llama 3.2 3B`), keeping every rate 100% verifiable in `PRICING_SOURCES.md`.
