# Pricing Sources (Verified 2026-12-17)

Every per-token list price, prompt caching rate, and batch/off-peak discount encoded in `src/lib/models.ts` was checked against official provider pricing pages on `2026-12-17`.

## OpenAI
- `gpt-6.3-astra` (Flagship): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-17
- `gpt-6.2-sol` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-17
- `gpt-6.1-terra` (Mid-tier Value): input $1.00 / output $5.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-17
- `gpt-6-luna` (Smallest): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-17
- Prompt caching: cached input read is $0.40 (`gpt-6.3-astra`), $0.10 (`gpt-6.2-sol`), $0.05 (`gpt-6.1-terra`), $0.01 (`gpt-6-luna`) per 1M tokens (minimum 1,024-token prefix; no separate write surcharge on standard cache) — https://openai.com/api/pricing — checked 2026-12-17
- Batch API: 50% discount off standard rates (24h completion window) — https://openai.com/api/pricing — checked 2026-12-17
- Note: Short-context rates (<=272,000 input tokens) are modeled; prompts exceeding 272K trigger OpenAI's long-context tier.

## Anthropic
- `claude-opus-5-5` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- `claude-sonnet-5-5` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- `claude-haiku-5-5` (Smallest, <=100K prompt tokens): input $0.10 / output $0.50 per 1M tokens (>100K steps to $0.50 / $2.50) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching (5m TTL):
  - `claude-opus-5-5`: write $5.00 (1.25x) / read $0.20 (0.05x) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - `claude-sonnet-5-5`: write $2.50 (1.25x) / read $0.10 (0.05x) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - `claude-haiku-5-5` (<=100K): write $0.125 (1.25x) / read $0.01 (0.10x) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Batch API (Message Batches): 50% off standard input, output, and cache read/write rates (stacks with prompt caching) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17

## Google (Gemini)
- `gemini-4-carbon` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-4-hydrogen` (Mid-tier): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-3.8-flash` (Mid-tier Fast, introductory pricing valid through Dec 31, 2026): input $0.75 / output $3.75 per 1M tokens (scheduled standard $1.50 / $7.50 from Jan 1, 2027) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- `gemini-3.5-flash-lite` (Smallest): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Prompt caching:
  - `gemini-4-carbon`: implicit cache read $0.20 per 1M tokens (95% off, >=4,096 prefix tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - `gemini-4-hydrogen`: implicit cache read $0.075 per 1M tokens (95% off, >=4,096 prefix tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - `gemini-3.8-flash`: cached input $0.075 per 1M tokens (>=1,024 prefix tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - `gemini-3.5-flash-lite`: cached input $0.03 per 1M tokens (>=1,024 prefix tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Batch API: 50% discount off standard rates (24h window) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17

## Mistral AI
- `mistral-large-4` (Flagship): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- `mistral-small-4` (`mistral-small-2603`, Mid-tier): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- `ministral-3-3b` (`ministral-3b-2512`, Smallest): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- Prompt caching: `mistral-large-4` cached input $0.07 per 1M tokens (64-token cache blocks; 90% discount). Cached input pricing is not listed for `mistral-small-4` or `ministral-3-3b`, so the engine returns $0 caching savings on those two models — https://docs.mistral.ai — checked 2026-12-17
- Batch API: 50% off standard rates via JSONL Batch API — https://docs.mistral.ai — checked 2026-12-17

## DeepSeek
- `deepseek-v4-pro` (Flagship, Peak rate baseline): input $1.32 / output $3.96 per 1M tokens (Off-Peak: $0.66 / $1.98) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- `deepseek-flash` (`DeepSeek-V4.1-Flash-1214`, Mid/Fast, Peak rate baseline): input $0.30 / output $1.20 per 1M tokens (Off-Peak: $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Prompt caching (automatic disk prefix cache, >=64 tokens):
  - `deepseek-v4-pro`: cache hit $0.044 Peak / $0.022 Off-Peak per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
  - `deepseek-flash`: cache hit $0.006 Peak / $0.003 Off-Peak per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Async / Off-Peak note: DeepSeek consolidated its API into two active endpoints (`deepseek-v4-pro` and `deepseek-flash`) and discounts off-peak hours (outside 01:00–04:00 and 06:00–10:00 UTC weekdays) by 50% rather than running a separate `/v1/batches` queue. Our engine treats `batchableShare` on DeepSeek Peak SKUs as eligible for Off-Peak scheduling (50% off) while blocking automatic downgrade of synchronous 24/7 traffic onto the `deepseek-flash-offpeak` rate.

## Together AI (Hosted Open-Weight)
- `meta-llama/Llama-3.3-70B-Instruct-Turbo` (Flagship open-weight): input $1.04 / output $1.04 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- `Qwen/Qwen3.5-9B` (Mid-tier high-reasoning open-weight): input $0.17 / output $0.25 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` (Mid-tier open-weight): input $0.18 / output $0.18 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- `meta-llama/Llama-3.2-3B-Instruct` (Smallest open-weight): input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- Prompt caching: Not enabled on standard Llama/Qwen serverless SKUs above ($0 caching savings modeled).
- Batch API: 50% discount on Together Serverless Batch API (24h window) — https://docs.together.ai — checked 2026-12-17
