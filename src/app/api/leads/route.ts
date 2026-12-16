import { NextResponse } from "next/server";
import {
  getPublicReportById,
  hasDatabaseConfigured,
  markLeadEmailSent,
  saveLeadRecord,
} from "@/lib/db";
import { sendReportEmail } from "@/lib/email";
import {
  checkRateLimit,
  getClientIpFromHeaders,
  hashClientIp,
} from "@/lib/guardrails";
import { LeadCaptureSchema } from "@/lib/intake-schema";

function resolveOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && configured.startsWith("http")) {
    return configured.replace(/\/+$/, "");
  }
  const host = request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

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

  const parsed = LeadCaptureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid lead submission.",
      },
      { status: 400 },
    );
  }

  // Silently accept honeypot traps without writing to DB or sending email
  if (parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true, emailSent: false }, { status: 200 });
  }

  const ipHash = hashClientIp(getClientIpFromHeaders(request.headers));
  const rateLimit = await checkRateLimit({
    bucketKey: `leads:${ipHash}`,
    limit: 5,
    windowSeconds: 900,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many requests. Please wait ${rateLimit.retryAfterSeconds}s before requesting another email.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  if (!hasDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "Lead storage requires DATABASE_URL (Neon Postgres) to be configured.",
      },
      { status: 503 },
    );
  }

  const report = await getPublicReportById(parsed.data.reportId);
  if (!report) {
    return NextResponse.json(
      { ok: false, error: "Saved report not found." },
      { status: 404 },
    );
  }

  const leadId = await saveLeadRecord({
    reportId: parsed.data.reportId,
    email: parsed.data.email,
    companyName: parsed.data.companyName,
    role: parsed.data.role,
    monthlySpendBand: parsed.data.monthlySpendBand,
    leadType: parsed.data.leadType,
  });

  const reportUrl = `${resolveOrigin(request)}/r/${report.id}`;
  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    reportUrl,
    currentMonthlySpend: report.analysis.totals.currentMonthlySpend,
    optimizedMonthlySpend: report.analysis.totals.withMeterlineMonthlySpend,
    annualSavings: report.analysis.totals.totalWithMeterlineAnnualSavings,
    leadType: parsed.data.leadType,
  });

  if (emailResult.sent) {
    await markLeadEmailSent(leadId);
  }

  return NextResponse.json(
    {
      ok: true,
      emailSent: emailResult.sent,
      reportUrl,
      emailNote: emailResult.sent
        ? "Report emailed successfully."
        : `Lead saved to Postgres, but email delivery reported: ${emailResult.error}. You can still copy your report link directly.`,
    },
    { status: 201 },
  );
}
