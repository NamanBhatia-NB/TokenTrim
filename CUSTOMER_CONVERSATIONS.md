# Customer Conversations (`CUSTOMER_CONVERSATIONS.md`)

## Conversation 1 — Backend Developer at an AI SaaS Startup

- **Role:** Backend Developer
- **Company Stage:** Early-stage AI SaaS startup (approximately 8 employees)
- **Approximate Monthly LLM Spend:** $150–$200/month (approximately $180)
- **Providers and Models:** OpenAI and Google Gemini
- **Interview Duration:** 12 minutes

### Direct Quotes

1. "We initially used the same model everywhere because it was easier to maintain."
2. "Nobody has properly calculated how much we could save through caching."
3. "I would want to understand the assumptions behind the savings, not just see a percentage."

### Most Surprising Thing They Said

The team had already moved some document-processing workloads to cheaper models but had not properly explored prompt caching, despite frequently sending repeated system instructions and document-processing context. This revealed that developers may know about optimization techniques but lack visibility into their actual financial impact.

### What It Changed in TokenTrim

This feedback reinforced the need for separate workload-level cost calculations rather than treating all API usage as one category. It also motivated the inclusion of repeated-prefix caching estimates and transparent token assumptions so users can understand exactly how projected savings are calculated.

---

## Conversation 2 — Independent Developer Building AI Products

- **Role:** Independent Software Developer
- **Company Stage:** Solo Developer / Bootstrapped
- **Approximate Monthly LLM Spend:** $20–$35/month
- **Providers and Models:** OpenAI and DeepSeek
- **Interview Duration:** 11 minutes

### Direct Quotes

1. "I'm paying for everything myself, so unnecessary API expenses add up."
2. "I don't want to spend 20 minutes entering information to save two dollars."
3. "If the cheaper model consistently handles the task, there's no reason to pay extra."

### Most Surprising Thing They Said

For independent developers, the time required to optimize API spending can outweigh the financial benefit. Even when a cheaper model is available, spending significant time configuring an optimization tool may not make sense if the potential savings are negligible.

### What It Changed in TokenTrim

This feedback influenced the decision to prioritize a simple, fast calculator with workload presets and minimal manual input. It also validated the importance of showing honest savings estimates, including cases where optimization is not worthwhile, and allowing users to see complete results before requesting their email address.

---

## Conversation 3 — Engineering Manager at a Growing SaaS Company

- **Role:** Engineering Manager
- **Company Stage:** Series A SaaS Startup
- **Approximate Monthly LLM Spend:** $1,200–$1,800/month (approximately $1,500)
- **Providers and Models:** OpenAI and Anthropic
- **Interview Duration:** 14 minutes

### Direct Quotes

1. "Our usage has increased as more customers started using the AI features."
2. "The challenge is identifying which workloads are actually suitable for batch processing."
3. "A generic benchmark score isn't enough to make a production change."

### Most Surprising Thing They Said

Despite having a relatively significant monthly API budget, the engineering team was not interested in automatically replacing expensive models with cheaper alternatives. Their priority was identifying which workloads could be optimized safely without compromising customer-facing quality or production reliability.

### What It Changed in TokenTrim

This feedback highlighted the importance of distinguishing estimated savings from validated savings. It also influenced the decision to make batch-processing eligibility an explicit input and provide workload-specific explanations of alternative models rather than recommending replacements based solely on generic benchmark scores.

---

## Key Insights Across All Three Conversations

1. **Cost visibility is a major problem:** Developers often know that optimization is possible but lack a clear understanding of the actual savings from techniques such as prompt caching, model switching, and batch processing.

2. **Different users have different optimization needs:** Independent developers prioritize simplicity and time savings, while growing SaaS teams need detailed workload-level analysis and confidence in production reliability.

3. **Transparency builds trust:** Users want to understand token assumptions, pricing calculations, and the methodology behind projected savings rather than receiving unexplained percentages.

4. **Quality matters alongside cost:** Cheaper models are suitable for some workloads, such as classification and extraction, but customer-facing workflows require additional evaluation before switching.

5. **Optimization should be workload-specific:** Model selection, caching, and batch processing should be evaluated separately for each workload instead of applying one recommendation to the entire application.

### Product Decisions Validated by the Interviews

- Introduce separate workload-level cost calculations.
- Show transparent token usage and pricing assumptions.
- Include prompt caching and batch-processing savings estimates.
- Provide workload presets to reduce manual configuration.
- Display estimated savings honestly, including when savings are negligible.
- Allow users to access complete results before email capture.
- Distinguish estimated savings from experimentally validated savings.
- Explain model alternatives in the context of workload quality and reliability.

**Conclusion:** These three conversations suggest that TokenTrim should not simply be a cheaper-model recommendation tool. It should help developers understand where their LLM spending comes from, estimate realistic optimization opportunities, and make informed cost-versus-quality decisions.