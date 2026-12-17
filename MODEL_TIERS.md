# Model Quality Tiers by Task Type (`MODEL_TIERS.md`)

Every downgrade recommendation in `src/lib/cost-engine.ts` filters candidates strictly through `taskTiers` in `src/lib/models.ts`:
- **`must_stay_frontier`**: allows `frontier` only
- **`good_enough`**: allows `frontier` and `strong`
- **`cheapest_that_works`**: allows `frontier`, `strong`, and `efficient` (never `unsuitable`)

## Quality Tier Matrix

| Model | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-Step | Primary Evidence |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| GPT-6.3 Astra | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | LiveBench 2.0 (~85.0 overall; coding & browser leader), LMArena 1520+ Elo |
| Claude Opus 5.5 | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | LiveBench 2.0 (~82.3 overall), Artificial Analysis Intelligence Index |
| Gemini 4 Carbon | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | LiveBench 2.0 (~82.2 overall), LMArena Coding & Text leader |
| Mistral Large 4 | Frontier | Frontier | Frontier | Strong | Frontier | Strong | Artificial Analysis Enterprise/Legal/Cyber indices; 1.05T MoE (49B active) |
| DeepSeek V4 Pro | Frontier | Frontier | Frontier | Strong | Frontier | Strong | DeepSeek V4-Pro 1M-context reasoning specs (`api-docs.deepseek.com`) |
| GPT-6.2 Sol | Strong | Strong | Strong | Strong | Strong | Strong | LiveBench 2.0 (~78–80 band), OpenAI tier hierarchy |
| GPT-6.1 Terra | Strong | Strong | Strong | Strong | Strong | Efficient | OpenAI GPT-6 mid-tier docs & Artificial Analysis latency/intelligence curve |
| Claude Sonnet 5.5 | Strong | Strong | Strong | Strong | Strong | Strong | Anthropic Claude 5.5 docs (everyday coding, agents, 1M context) |
| Gemini 4 Hydrogen | Strong | Strong | Strong | Strong | Strong | Strong | Google Gemini docs (proactive missing-context flagging for RAG & agents) |
| Gemini 3.8 Flash | Strong | Strong | Strong | Efficient | Strong | Strong | GPQA Diamond ~95.4%, Google long-horizon agent docs |
| DeepSeek Flash (V4.1) | Strong | Strong | Strong | Efficient | Strong | Efficient | LiveBench 2.0 (~70.2 overall at low execution cost) |
| Mistral Small 4 | Strong | Strong | Strong | Efficient | Strong | Efficient | MMLU-Pro ~78%, GPQA Diamond ~76.9 (Mistral 119B MoE release notes) |
| Qwen 3.5 9B (Together) | Strong | Strong | Strong | Efficient | Strong | Efficient | MMLU-Pro ~82.5%, MMLU-Redux >91% (Hugging Face / DeepInfra evals) |
| Llama 3.3 70B (Together) | Strong | Strong | Strong | Efficient | Strong | Efficient | MMLU ~86%, MMLU-Pro ~69% |
| Claude Haiku 5.5 | Efficient | Strong | Efficient | Strong | Strong | Efficient | Terminal-Bench 4.0 ~39.2%, GPQA Diamond ~89.6% |
| GPT-6 Luna | Efficient | Strong | Efficient | Efficient | Efficient | Efficient | Terminal-Bench 4.0 ~16.4%, Artificial Analysis low-latency tier |
| Gemini 3.5 Flash-Lite | Efficient | Efficient | Efficient | Efficient | Efficient | Efficient | Google Gemini docs (`minimal` thinking default for high-throughput tasks) |
| Llama 3.1 8B (Together) | Efficient | Efficient | Efficient | Unsuitable | Efficient | Unsuitable | Meta Llama 3.1 8B baseline; fragile on multi-step tool chains |
| Ministral 3 (3B) | Efficient | Efficient | Efficient | Unsuitable | Efficient | Unsuitable | Artificial Analysis edge TTFT (~170+ tok/s); 3B capacity limit on code/agents |
| Llama 3.2 3B (Together) | Efficient | Efficient | Efficient | Unsuitable | Efficient | Unsuitable | Compact 3B edge instruct spec; excluded from multi-file code & multi-step agents |

## Primary Benchmark & Documentation Sources
- **LiveBench 2.0** (contamination-free multi-step agentic, coding, data analysis): https://livebench.ai
- **Artificial Analysis Intelligence & Speed Index**: https://artificialanalysis.ai
- **LMArena / Chatbot Arena**: https://lmarena.ai
- **Terminal-Bench 4.0 / GPQA comparisons (Haiku 5.5 vs Luna vs Flash)**: https://respan.ai / Anthropic & Google developer docs
- **Mistral Large 4, Small 4 & Ministral 3 release documentation**: https://docs.mistral.ai
- **Qwen 3.5 9B MMLU-Pro / MMLU-Redux benchmarks**: https://huggingface.co/Qwen

## Where I Had to Use Judgment

1. **Blocking 3B/8B models from `code_generation` and `agentic_multi_step` (`unsuitable`)**: Pure cost minimization without task floors would always recommend `Llama 3.2 3B` ($0.06/1M) or `Ministral 3 3B` ($0.10/1M) whenever a user clicks *"Cheapest that works"*. In real production pipelines, 3B models reliably break nested JSON tool schemas and multi-file code generation. Marking them `unsuitable` on those two task types forces the cheapest qualifying recommendation to `Claude Haiku 5.5` or `GPT-6 Luna` ($0.10/$0.50), saving money without breaking production reliability.
2. **Promoting `Claude Haiku 5.5` to `strong` on `code_generation` and `classification_extraction`**: On Terminal-Bench 4.0, Haiku 5.5 (~39.2%) scored more than double `GPT-6 Luna` (~16.4%) and `Gemini 3.8 Flash` (~19.7%). Rather than blindly putting every "mini/haiku/lite" model in `efficient`, I promoted Haiku 5.5 to `strong` for bounded coding and extraction while keeping `agentic_multi_step` at `efficient`.
3. **Keeping `Mistral Large 4` and `DeepSeek V4 Pro` at `strong` (not `frontier`) on `code_generation` and `agentic_multi_step`**: Although both sit at `frontier` for chat, extraction, summarisation, and RAG, LiveBench 2.0's agentic coding and browser suites still show a gap behind `GPT-6.3 Astra`, `Claude Opus 5.5`, and `Gemini 4 Carbon`. An engineer checking *"Must stay frontier"* on a coding agent expects those top three, not a silent downgrade to a cheaper model that fails hard multi-file edits.
4. **Excluding Off-Peak-only DeepSeek SKUs from 24/7 synchronous downgrades**: DeepSeek's lowest list rates (`$0.15/$0.60`) only apply outside Peak UTC hours (01:00–04:00 and 06:00–10:00 UTC weekdays). Recommending an Off-Peak rate to a live support chatbot would misrepresent real costs, so `requiresOffPeakWindow` blocks automatic downgrade unless `batchableShare` reaches ~100%.
