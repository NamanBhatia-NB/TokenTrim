import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIpFromHeaders,
  hashClientIp,
} from "@/lib/guardrails";
import { extractWorkloadWithGemini } from "@/lib/intake-llm";
import { PlainEnglishRequestSchema } from "@/lib/intake-schema";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = PlainEnglishRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid workload description.",
      },
      { status: 400 },
    );
  }

  const ipHash = hashClientIp(getClientIpFromHeaders(request.headers));
  const rateLimit = await checkRateLimit({
    bucketKey: `intake:${ipHash}`,
    limit: 10,
    windowSeconds: 900,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason: "rate_limited",
        message: `Rate limit reached (10 AI parses / 15 min). Switched to manual builder — retry in ${rateLimit.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const result = await extractWorkloadWithGemini(parsed.data.description);
  if (!result.ok) {
    const status =
      result.reason === "daily_budget_exhausted"
        ? 503
        : result.reason === "timeout"
          ? 504
          : 200;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 200 });
}
