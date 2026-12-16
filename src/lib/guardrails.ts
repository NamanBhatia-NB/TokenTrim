import crypto from "node:crypto";
import { ensureDbSchema, getSqlClient, hasDatabaseConfigured } from "./db";

/** Hard ceiling enforced in code regardless of higher environment configuration. */
export const HARD_DAILY_LLM_CAP_USD = 5.0;

/** Conservative token pricing rates for Gemini 3.5 Flash-Lite used for intake ($0.30/1M in, $2.50/1M out). */
export const INTAKE_MODEL_ID = "gemini-3.5-flash-lite";
export const INTAKE_INPUT_USD_PER_1M = 0.3;
export const INTAKE_OUTPUT_USD_PER_1M = 2.5;

/** Pre-reserved conservative upper bound per intake call (~$0.005 cover up to 1,500 chars + 1,200 output tokens with buffer). */
export const INTAKE_RESERVE_USD = 0.005;

export function getConfiguredDailyCapUsd(): number {
  const raw = Number(process.env.LLM_DAILY_CAP_USD ?? HARD_DAILY_LLM_CAP_USD);
  if (!Number.isFinite(raw) || raw <= 0) return HARD_DAILY_LLM_CAP_USD;
  return Math.min(HARD_DAILY_LLM_CAP_USD, raw);
}

export function estimateIntakeCallCostUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  const safeIn = Math.max(0, inputTokens);
  const safeOut = Math.max(0, outputTokens);
  return (
    (safeIn / 1_000_000) * INTAKE_INPUT_USD_PER_1M +
    (safeOut / 1_000_000) * INTAKE_OUTPUT_USD_PER_1M
  );
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function hashClientIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT?.trim() || "tokentrim-default-salt";
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

// Local in-memory fallback when DATABASE_URL is absent in dev/test runs.
const memoryRateBuckets = new Map<string, { windowStartMs: number; count: number }>();
const memoryDailySpend = new Map<string, number>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(params: {
  bucketKey: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const { bucketKey, limit, windowSeconds } = params;

  if (!hasDatabaseConfigured()) {
    const now = Date.now();
    const entry = memoryRateBuckets.get(bucketKey);
    if (!entry || now - entry.windowStartMs >= windowSeconds * 1000) {
      memoryRateBuckets.set(bucketKey, { windowStartMs: now, count: 1 });
      return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
    }
    if (entry.count >= limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.windowStartMs + windowSeconds * 1000 - now) / 1000),
      );
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    entry.count += 1;
    return { allowed: true, remaining: limit - entry.count, retryAfterSeconds: 0 };
  }

  await ensureDbSchema();
  const sql = getSqlClient();

  const rows = await sql`
    INSERT INTO rate_limits (key, window_start, count)
    VALUES (${bucketKey}, NOW(), 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN EXTRACT(EPOCH FROM (NOW() - rate_limits.window_start)) >= ${windowSeconds}
        THEN 1
        ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN EXTRACT(EPOCH FROM (NOW() - rate_limits.window_start)) >= ${windowSeconds}
        THEN NOW()
        ELSE rate_limits.window_start
      END
    RETURNING
      count,
      GREATEST(
        1,
        CEIL(${windowSeconds} - EXTRACT(EPOCH FROM (NOW() - window_start)))
      )::int AS retry_after
  `;

  const count = Number(rows[0].count);
  const retryAfterSeconds = Number(rows[0].retry_after);

  if (count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: 0,
  };
}

export async function reserveDailyLlmBudget(
  reserveUsd = INTAKE_RESERVE_USD,
): Promise<{ allowed: boolean; spentTodayUsd: number; capUsd: number }> {
  const capUsd = getConfiguredDailyCapUsd();
  const dayUtc = new Date().toISOString().slice(0, 10);

  if (!hasDatabaseConfigured()) {
    const spent = memoryDailySpend.get(dayUtc) ?? 0;
    if (spent + reserveUsd > capUsd) {
      return { allowed: false, spentTodayUsd: spent, capUsd };
    }
    memoryDailySpend.set(dayUtc, spent + reserveUsd);
    return { allowed: true, spentTodayUsd: spent + reserveUsd, capUsd };
  }

  await ensureDbSchema();
  const sql = getSqlClient();

  // Ensure row for today exists first
  await sql`
    INSERT INTO llm_daily_spend (day_utc, calls_count, estimated_cost_usd, input_tokens, output_tokens)
    VALUES (${dayUtc}::date, 0, 0, 0, 0)
    ON CONFLICT (day_utc) DO NOTHING
  `;

  // Atomic guarded increment: never breaches cap even under concurrent requests
  const updated = await sql`
    UPDATE llm_daily_spend
    SET
      calls_count = calls_count + 1,
      estimated_cost_usd = estimated_cost_usd + ${reserveUsd}
    WHERE day_utc = ${dayUtc}::date
      AND estimated_cost_usd + ${reserveUsd} <= ${capUsd}
    RETURNING estimated_cost_usd
  `;

  if (!updated.length) {
    const current = await sql`
      SELECT estimated_cost_usd FROM llm_daily_spend WHERE day_utc = ${dayUtc}::date
    `;
    return {
      allowed: false,
      spentTodayUsd: Number(current[0]?.estimated_cost_usd ?? capUsd),
      capUsd,
    };
  }

  return {
    allowed: true,
    spentTodayUsd: Number(updated[0].estimated_cost_usd),
    capUsd,
  };
}

export async function reconcileDailyLlmBudget(params: {
  reservedUsd: number;
  actualInputTokens: number;
  actualOutputTokens: number;
}): Promise<void> {
  const actualUsd = estimateIntakeCallCostUsd(
    params.actualInputTokens,
    params.actualOutputTokens,
  );
  const deltaUsd = actualUsd - params.reservedUsd;
  const dayUtc = new Date().toISOString().slice(0, 10);

  if (!hasDatabaseConfigured()) {
    const spent = memoryDailySpend.get(dayUtc) ?? 0;
    memoryDailySpend.set(dayUtc, Math.max(0, spent + deltaUsd));
    return;
  }

  const sql = getSqlClient();
  await sql`
    UPDATE llm_daily_spend
    SET
      estimated_cost_usd = GREATEST(0, estimated_cost_usd + ${deltaUsd}),
      input_tokens = input_tokens + ${Math.max(0, params.actualInputTokens)},
      output_tokens = output_tokens + ${Math.max(0, params.actualOutputTokens)}
    WHERE day_utc = ${dayUtc}::date
  `;
}
