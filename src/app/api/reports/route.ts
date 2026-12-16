import { NextResponse } from "next/server";
import { analyzeWorkload } from "@/lib/cost-engine";
import { hasDatabaseConfigured, savePublicReport } from "@/lib/db";
import {
  checkRateLimit,
  getClientIpFromHeaders,
  hashClientIp,
} from "@/lib/guardrails";
import { CreateReportRequestSchema } from "@/lib/intake-schema";
import { generateReportId } from "@/lib/report-id";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const parsed = CreateReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid workload lines.",
      },
      { status: 400 },
    );
  }

  const ipHash = hashClientIp(getClientIpFromHeaders(request.headers));
  const rateLimit = await checkRateLimit({
    bucketKey: `reports:${ipHash}`,
    limit: 30,
    windowSeconds: 900,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many report requests. Please wait a few minutes.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const analysis = analyzeWorkload(parsed.data.lines);

  if (!hasDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: true,
        persisted: false,
        id: null,
        workload: parsed.data.lines,
        analysis,
        warning:
          "Neon DATABASE_URL is not configured yet, so this report is rendered locally without a persistent share link.",
      },
      { status: 200 },
    );
  }

  try {
    const id = generateReportId(10);
    const saved = await savePublicReport({
      id,
      workload: parsed.data.lines,
      analysis,
    });
    return NextResponse.json(
      {
        ok: true,
        persisted: true,
        id: saved.id,
        workload: saved.workload,
        analysis: saved.analysis,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Failed to store report: ${err.message}`
            : "Failed to store report.",
      },
      { status: 500 },
    );
  }
}
