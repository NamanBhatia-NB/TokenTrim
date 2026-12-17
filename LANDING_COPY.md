# Landing Copy (`LANDING_COPY.md`)

## Hero Section
- **Headline (9 words):** Cut your LLM API bill without rewriting your app.
- **Subheadline (20 words):** Describe your workload in plain English or enter volumes manually. Get instant model downgrades, caching, batch, and routing math.
- **Primary CTA:** Extract Workload for Review *(intake mode)* / Calculate Cost Breakdown *(manual/review mode)*
- **Secondary CTA (High-Savings >$1,000/mo):** Book Meterline Capacity Review
- **Secondary CTA (Lean <$50/mo):** Tell Me When Prices Drop

## Social Proof Block *(Mocked for Assignment)*
> **[MOCKED SOCIAL PROOF — Placeholder Testimonials]**
> *"We were sending 180k daily support-ticket tags to a frontier model just because that's what we launched with. TokenTrim showed us how prompt caching plus routing saved \$3,400/month in ten minutes."* — **R.K., VP Engineering at Seed SaaS (Mocked)**
> *"Most calculators guess savings out of thin air. Seeing the exact downgrade order and why caching didn't stack on an already-replaced model made our CFO trust the numbers."* — **M.S., Founding Engineer (Mocked)**

## Frequently Asked Questions (FAQ)

### 1. Is my data stored?
Only if you generate a shareable report link or submit your email. When you calculate a report, we store only your anonymized workload lines (model names, token averages, task types, and savings numbers) so the public `/r/[id]` link works. If you choose to enter your email or company name to receive the report or book a Meterline call, those fields are stored separately in a private leads table and **never** appear on the public report URL or Open Graph preview card.

### 2. How accurate is this?
Every dollar figure comes from a deterministic TypeScript cost engine using verified per-1M token list rates, cache pricing, and batch discounts checked directly against OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI documentation (`PRICING_SOURCES.md`). Levers are applied sequentially on remaining spend so discounts never double-count. Output depends on your input accuracy—especially average input/output token counts, repeated prefix share, and whether traffic can tolerate 24-hour batch latency.

### 3. Does this use AI to calculate my bill?
No. The only AI call is the optional plain-English workload parser (`gemini-3.5-flash-lite`), which fills the form for you to review and edit with every estimated number tagged `Inferred`. You can turn AI off completely with one click and still run every calculation locally in deterministic code.

### 4. What does Meterline actually add on top of self-serve savings?
You can capture model downgrades, prompt caching, and batch API discounts yourself by updating API calls in your codebase. Meterline adds two things without engineering rewrites: an automated routing gateway that sends trivial requests to compact models safely, plus a flat 20% committed-capacity discount applied to your remaining spend.

### 5. What if my workload is already optimized?
We tell you honestly. If your self-serve savings are under \$50/month or under 5% of your current spend, we won't invent fake savings or push a sales call—instead, we offer an optional email alert if any provider drops prices on the models you already use.
