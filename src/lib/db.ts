import { neon } from "@neondatabase/serverless";
import type {
  CostAnalysisResult,
  PublicReportPayload,
  WorkloadLineInput,
} from "./types";

let schemaPromise: Promise<void> | null = null;

export function hasDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getSqlClient() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

export async function ensureDbSchema(): Promise<void> {
  if (!hasDatabaseConfigured()) return;
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    const sql = getSqlClient();
    await sql`
      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        workload_json JSONB NOT NULL,
        analysis_json JSONB NOT NULL,
        current_monthly_spend NUMERIC(12, 2) NOT NULL,
        optimized_monthly_spend NUMERIC(12, 2) NOT NULL,
        total_monthly_savings NUMERIC(12, 2) NOT NULL,
        total_annual_savings NUMERIC(12, 2) NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS leads (
        id SERIAL PRIMARY KEY,
        report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        company_name TEXT,
        role TEXT,
        monthly_spend_band TEXT,
        lead_type TEXT NOT NULL,
        email_sent BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        window_start TIMESTAMPTZ NOT NULL,
        count INTEGER NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS llm_daily_spend (
        day_utc DATE PRIMARY KEY,
        calls_count INTEGER NOT NULL DEFAULT 0,
        estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0
      )
    `;
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });

  return schemaPromise;
}

export async function savePublicReport(params: {
  id: string;
  workload: WorkloadLineInput[];
  analysis: CostAnalysisResult;
}): Promise<PublicReportPayload> {
  await ensureDbSchema();
  const sql = getSqlClient();
  const { id, workload, analysis } = params;

  const rows = await sql`
    INSERT INTO reports (
      id,
      workload_json,
      analysis_json,
      current_monthly_spend,
      optimized_monthly_spend,
      total_monthly_savings,
      total_annual_savings
    )
    VALUES (
      ${id},
      ${JSON.stringify(workload)}::jsonb,
      ${JSON.stringify(analysis)}::jsonb,
      ${analysis.totals.currentMonthlySpend},
      ${analysis.totals.withMeterlineMonthlySpend},
      ${analysis.totals.totalWithMeterlineMonthlySavings},
      ${analysis.totals.totalWithMeterlineAnnualSavings}
    )
    RETURNING id, created_at
  `;

  return {
    id: rows[0].id as string,
    createdAt: new Date(rows[0].created_at as string).toISOString(),
    workload,
    analysis,
  };
}

/**
 * Intentionally fetches ONLY from `reports` — never joins `leads` so PII
 * (email, companyName, role) can never leak into public `/r/[id]` responses or OG images.
 */
export async function getPublicReportById(
  id: string,
): Promise<PublicReportPayload | null> {
  if (!hasDatabaseConfigured()) return null;
  await ensureDbSchema();
  const sql = getSqlClient();

  const rows = await sql`
    SELECT id, created_at, workload_json, analysis_json
    FROM reports
    WHERE id = ${id}
    LIMIT 1
  `;

  if (!rows.length) return null;

  const row = rows[0];
  return {
    id: row.id as string,
    createdAt: new Date(row.created_at as string).toISOString(),
    workload: row.workload_json as WorkloadLineInput[],
    analysis: row.analysis_json as CostAnalysisResult,
  };
}

export async function saveLeadRecord(params: {
  reportId: string;
  email: string;
  companyName: string;
  role: string;
  monthlySpendBand: string;
  leadType: string;
}): Promise<number> {
  await ensureDbSchema();
  const sql = getSqlClient();

  const rows = await sql`
    INSERT INTO leads (
      report_id,
      email,
      company_name,
      role,
      monthly_spend_band,
      lead_type,
      email_sent
    )
    VALUES (
      ${params.reportId},
      ${params.email},
      ${params.companyName || null},
      ${params.role || null},
      ${params.monthlySpendBand || null},
      ${params.leadType},
      FALSE
    )
    RETURNING id
  `;

  return Number(rows[0].id);
}

export async function markLeadEmailSent(leadId: number): Promise<void> {
  if (!hasDatabaseConfigured()) return;
  const sql = getSqlClient();
  await sql`
    UPDATE leads
    SET email_sent = TRUE
    WHERE id = ${leadId}
  `;
}
