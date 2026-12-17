# Go-To-Market Plan (`GTM.md`)

## Exact Target User
**Engineering Lead / VP of Engineering (or Technical Co-Founder) at a Seed to Series B B2B SaaS company (10–60 employees)** whose product ships 2–5 production LLM features (support copilot, document extraction, RAG search, background tagging) and whose monthly OpenAI/Anthropic invoice just crossed **\$2,000–\$20,000/month**. They own architecture and cloud gross margin, not procurement.

## The Trigger Moment
Three concrete triggers push them to search for help on a Tuesday morning:
1. **The AWS/OpenAI bill shock email**: Monthly API spend jumped 40%+ after onboarding one mid-market customer, shrinking gross margin right before a board update.
2. **A new model family release**: Seeing a provider announce a cheaper Flash/Luna/Haiku tier on X or Hacker News and wondering whether migrating their classifier or RAG pipeline is actually worth an engineer's sprint.
3. **What they search**: `"how to reduce openai api bill"`, `"llm prompt caching calculator"`, `"when to use batch api vs model downgrade"`, `"cheaper alternative to gpt-6 / claude opus for classification"`.

## Where They Spend Time Online
- **Newsletters**: *TLDR AI*, *Latent Space*, *Ben's Bites*, *The Pragmatic Engineer* (for engineering leadership economics).
- **Communities & Discords**: Latent Space Discord, MLOps Community Slack, Y Combinator / Indie Hackers / r/LocalLLaMA & r/SaaS discussions on unit margins.
- **X (Twitter) & Hacker News**: Following practical infra builders (`@simonw`, `@swyx`, `@hwchase17`, OpenAI/Anthropic DevRel threads) and Show HN posts with live benchmarks and cost breakdowns.

## First 100 Users in 30 Days ($0 Paid Budget)

- **Days 1–7 — Launch Asset & Public Benchmark Thread (Target: 35 users)**: Publish a breakdown post (*"We audited 10 common SaaS LLM stacks—here's why teams double-count caching & batch savings"*) linking directly to **TokenTrim** pre-loaded with realistic presets. Share as a **Show HN** post and a concise X thread with clean screenshots of the waterfall savings card.
- **Days 8–15 — Direct Founder & Eng Lead Micro-Outreach (Target: 25 users)**: Find 30 engineering leads posting on X, LinkedIn, or MLOps Slack about high AI COGS or context-window bills. Instead of pitching Meterline, send a pre-filled TokenTrim report link modeling their public stack (e.g., *"Modeled a 100k-ticket RAG flow like yours—caching cuts 54% before touching your prompt"*).
- **Days 16–24 — Niche Newsletter Sponsorship Swaps & Engineering Guest Posts (Target: 25 users)**: Pitch a 600-word technical teardown (*"Stop Sending Classification Jobs to Frontier Models: A Deterministic Savings Order"*) to *TLDR AI* / *Latent Space* / *Console.dev* open-source tool roundups and developer FinOps blogs.
- **Days 25–30 — Open-Source Pricing JSON & Community PRs (Target: 15 users)**: Open-source TokenTrim's verified Dec 2026 `models.ts` pricing & tier dataset as a lightweight repo link so developers bookmarking pricing cheat sheets hit TokenTrim organically, while Product Hunt launch day converts built-up waitlist/community upvotes.

## One Unfair Channel Only Meterline Can Use
**Gateway Telemetry-Backed "Overpay Benchmarks"**: Because Meterline operates a live multi-provider routing gateway, it observes anonymized real-world request distributions across thousands of production workloads (e.g., *"68% of B2B extraction traffic hitting frontier endpoints fits cleanly on Haiku/Flash-tier models with <1% schema error"*). Meterline can automatically attach a one-click **"Compare Your API Key's Last 24h Traffic"** analyzer inside the Meterline sandbox or email quarterly **Stack Overpay Alerts** to saved TokenTrim users whenever a provider drops prices or Meterline gateway benchmarks validate a cheaper model—turning a static calculator into an ongoing proprietary funnel no third-party blog calculator can match.

## Good Week-1 Numbers
- **180–250 unique visitors** from Show HN + X launch thread
- **>= 45% completion rate** (visitors who complete a calculation and see results)
- **25+ unique shareable `/r/[id]` links created** (with 10%+ secondary clicks from shared URLs)
- **15+ email captures**, including **3–5 qualified high-savings (`>$1,000/mo`) leads** booking a Meterline capacity & routing review.
