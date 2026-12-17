import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/db";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export default async function OgReportImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: 72,
            backgroundColor: "#0f172a",
            color: "#ffffff",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ fontSize: 28, color: "#34d399", fontWeight: 700 }}>
            TokenTrim by Meterline
          </div>
          <div style={{ fontSize: 56, fontWeight: 800, marginTop: 18 }}>
            LLM Cost Optimization Report
          </div>
        </div>
      ),
      size,
    );
  }

  const { totals, lines } = report.analysis;
  const topLine = lines[0];
  const pct =
    totals.currentMonthlySpend > 0
      ? Math.round(
          (totals.totalWithMeterlineMonthlySavings /
            totals.currentMonthlySpend) *
            100,
        )
      : 0;

  const annualHeadline = `${formatUsd(totals.totalWithMeterlineAnnualSavings)} / yr`;
  const spendComparison = `${formatUsd(totals.currentMonthlySpend)}/mo current → ${formatUsd(totals.withMeterlineMonthlySpend)}/mo optimized`;
  const summaryFooter = `${lines.length} workload line(s)${
    topLine
      ? ` · ${topLine.currentModel.displayName} → ${topLine.targetModel.displayName}`
      : ""
  }`;
  const reductionLabel = `${pct}% Monthly Cost Reduction`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              fontSize: 26,
              fontWeight: 700,
              color: "#e2e8f0",
            }}
          >
            <span
              style={{
                backgroundColor: "#059669",
                color: "#ffffff",
                padding: "8px 14px",
                borderRadius: 12,
                fontSize: 24,
              }}
            >
              TT
            </span>
            <span>TokenTrim by Meterline</span>
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#064e3b",
              color: "#6ee7b7",
              padding: "10px 20px",
              borderRadius: 999,
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            {reductionLabel}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 26, color: "#94a3b8", fontWeight: 600 }}>
            Identified Annual Savings
          </div>
          <div
            style={{
              fontSize: 88,
              fontWeight: 800,
              color: "#34d399",
              lineHeight: 1.05,
            }}
          >
            {annualHeadline}
          </div>
          <div style={{ fontSize: 28, color: "#cbd5e1", marginTop: 8 }}>
            {spendComparison}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #334155",
            paddingTop: 24,
            fontSize: 22,
            color: "#94a3b8",
          }}
        >
          <span>{summaryFooter}</span>
          <span style={{ color: "#6ee7b7" }}>tokentrim · deterministic audit</span>
        </div>
      </div>
    ),
    size,
  );
}
