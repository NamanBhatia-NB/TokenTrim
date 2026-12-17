# Unit Economics (`UNIT_ECONOMICS.md`)

## Customer Lifetime Value (LTV) to Meterline

Meterline sells two stacked products to engineering teams spending >\$2,500/month on LLM APIs:
1. **Committed-Use Capacity** (20% discount off list price, sourced via Meterline wholesale volume commitments at ~32% wholesale discount -> **~12% gross spread** on pass-through spend).
2. **Routing Gateway SaaS + Telemetry Margin** (captures ~15–20% net margin on routed spend through intelligent small-model routing + a \$299/mo platform fee on Pro plans).

**Assumptions for an Average Converted Customer:**
- Average customer *pre-optimization* monthly spend: **\$6,000/mo**
- Post-optimization spend routed through Meterline (after ~50% architectural savings): **\$3,000/mo**
- Blended Meterline gross margin across committed spread + routing value + platform fee: **~18% effective take/margin on \$3,000/mo + \$299/mo base** = **~\$839/mo gross profit** (`~$10,068` annual gross profit per customer).
- **Annual Contract Value (ACV — Gross Profit basis / Net Revenue to Meterline)**: **\$10,000/yr** (total billed API volume ~$39,600/yr; Meterline net retained margin ~$10,000/yr).
- **Average Customer Lifespan**: 24 months (50% annual net retention / 4.2% monthly logo churn offset by usage expansion as customers add AI features).
- **Estimated LTV**: `\$839/mo × 24 months =` **\$20,136** (conservatively **~\$18,000–\$20,000 LTV** after support onboarding costs).

## Customer Acquisition Cost (CAC) by GTM Channel

TokenTrim's engineering + hosting footprint is lightweight (Vercel + Neon + Resend free/pro tiers + <\$5/day Gemini cap = **~\$150/month fixed infra**).
- **Channel 1: Organic Launch (Show HN, X, Product Hunt, Open Pricing Dataset)**
  - Cost: Founder/intern time (~40 hours valued at \$75/hr = \$3,000 amortized over 6 months = \$500/mo) + \$150/mo infra.
  - Expected output: ~200 reports/mo -> ~20 leads -> **2 paying customers/mo** -> **Blended CAC ≈ \$325 / customer**.
- **Channel 2: Targeted Outbound with Pre-Filled Audit Links**
  - Cost: ~10 hrs/mo founder/AE time (\$750/mo) sending 60 personalized reports -> 12 calls -> **2 paying customers/mo** -> **CAC ≈ \$375 / customer**.
- **Channel 3: Meterline Gateway "Price Drop" Nurture Loop**
  - Cost: Near-zero incremental cost (\$50/mo email automation) converting warm saved reports over 60–180 days -> **1 paying customer/mo** -> **CAC ≈ \$50 / customer**.
- **Sales Closing Cost (AE/Solutions Engineering Time)**: ~4 hours per closed deal + onboarding (~$400/deal) -> **Fully Loaded CAC ≈ \$700–\$800 / customer**, giving an **LTV:CAC ratio > 22:1** and **CAC payback < 1 month**.

## Funnel Conversion Math for Profitability

Suppose TokenTrim spends **\$1,500/month** total (infra + content + AE follow-up time) and converts at these conservative B2B self-serve rates:
- `Report Completed -> Email Saved`: **18%**
- `Email Saved -> High-Savings Qualified (>$1k/mo savings) & Call Booked`: **25% of leads** (`4.5%` of total reports)
- `Call Booked -> Paying Meterline Customer`: **25%** (`1.125%` of total reports)

**Break-even check**: At `\$10,000` annual net margin per customer (`\$839/mo`), closing just **1 customer every 5 months** pays for TokenTrim's \$1,500/mo operating cost. At **400 completed reports/month**, the funnel yields `400 × 1.125% = 4.5 new customers/month` (`\$45,000` net margin ACV added monthly).

## What Must Be True to Drive \$1M Net ARR in 18 Months

- Target: **\$1,000,000 net retained ARR** = **100 paying customers** at `\$10,000` average net ACV (or ~70 customers at `\$14,300` ACV with Series B accounts).
- At `1.125%` report-to-customer conversion: `100 / 0.01125 =` **~8,890 completed reports over 18 months** (~**495 reports/month** average, ramping from 200/mo to 800+/mo via SEO, `/r/[id]` OG shares, and price-drop re-audits).
- **Three non-negotiable assumptions**:
  1. **Share virality (`k >= 0.25`)**: Every 4 shared reports bring 1 incremental visitor audit from Slack/X.
  2. **Active model price churn**: Quarterly price cuts trigger 2–3×/yr re-audits via email alerts.
  3. **Gateway accuracy**: Meterline's production router delivers within **±15%** of projected savings during onboarding pilots.
