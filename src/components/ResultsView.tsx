import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, ShieldCheck, Sparkles } from "lucide-react";
import { SavingsChart } from "./SavingsChart";
import { LeadCaptureForm } from "./LeadCaptureForm";
import type { CostAnalysisResult } from "@/lib/types";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

interface ResultsViewProps {
  analysis: CostAnalysisResult;
  reportId: string | null;
  isPublicShare?: boolean;
}

export function ResultsView({
  analysis,
  reportId,
  isPublicShare = false,
}: ResultsViewProps) {
  const { totals, lines, recommendationTier } = analysis;

  return (
    <div className="space-y-8">
      {/* Headline Metric Cards */}
      <section aria-labelledby="headline-results-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2
              id="headline-results-heading"
              className="text-2xl font-extrabold tracking-tight text-slate-900"
            >
              Cost Audit Summary
            </h2>
            <p className="text-sm text-slate-600">
              Deterministic breakdown across {lines.length} workload{" "}
              {lines.length === 1 ? "line" : "lines"} using published Dec 2026 rates.
            </p>
          </div>
          {isPublicShare && (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              Audit Your Own Stack Free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Current Monthly Spend
            </p>
            <p className="mt-2 font-mono-nums text-3xl font-extrabold text-slate-900 sm:text-4xl">
              {formatUsd(totals.currentMonthlySpend)}
              <span className="text-base font-medium text-slate-600">/mo</span>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Uncached synchronous list pricing
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
              Optimized Monthly Spend
            </p>
            <p className="mt-2 font-mono-nums text-3xl font-extrabold text-emerald-900 sm:text-4xl">
              {formatUsd(totals.selfServeMonthlySpend)}
              <span className="text-base font-medium text-emerald-800">/mo</span>
            </p>
            <p className="mt-1 text-xs text-emerald-900">
              With Meterline 20% committed:{" "}
              <strong className="font-mono-nums">
                {formatUsd(totals.withMeterlineMonthlySpend)}/mo
              </strong>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-900 bg-slate-900 p-5 text-white shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Total Annual Savings
            </p>
            <p className="mt-2 font-mono-nums text-3xl font-extrabold text-white sm:text-4xl">
              {formatUsd(totals.totalWithMeterlineAnnualSavings)}
              <span className="text-base font-medium text-slate-300">/yr</span>
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {formatUsd(totals.selfServeAnnualSavings)}/yr self-serve +{" "}
              {formatUsd(totals.committedCapacityMonthlySavings * 12)}/yr Meterline
            </p>
          </div>
        </div>
      </section>

      {/* Honest Threshold Banner */}
      {recommendationTier === "high_savings_meterline" && (
        <aside className="rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-slate-50 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Meterline High-Impact Match (&gt;$1,000/mo savings)
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Lock in{" "}
                <span className="font-mono-nums text-emerald-800">
                  {formatUsd(totals.totalWithMeterlineMonthlySavings)}/mo
                </span>{" "}
                without writing custom router code
              </h3>
              <p className="text-sm text-slate-700">
                Meterline&apos;s routing gateway sends trivial requests to compact
                models automatically while applying a flat 20% committed-capacity
                discount across providers—adding{" "}
                <strong className="font-mono-nums">
                  {formatUsd(totals.committedCapacityMonthlySavings)}/mo
                </strong>{" "}
                on top of self-serve savings.
              </p>
            </div>
            {!isPublicShare && (
              <a
                href="#save-report"
                className="shrink-0 rounded-xl bg-emerald-700 px-5 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Book Meterline Review
              </a>
            )}
          </div>
        </aside>
      )}

      {recommendationTier === "already_efficient" && (
        <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Already Running Efficiently
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Don&apos;t over-engineer this stack — savings are modest right now
              </h3>
              <p className="text-sm text-slate-700">
                Your current setup captures most available price efficiency
                (under $50/month or under 5% architectural savings left). Rather
                than adding routing complexity today, sign up below to get alerted
                whenever OpenAI, Anthropic, Google, Mistral, DeepSeek, or Together
                cuts prices on these models.
              </p>
            </div>
            {!isPublicShare && (
              <a
                href="#save-report"
                className="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-900 hover:bg-slate-100"
              >
                Alert Me on Price Drops
              </a>
            )}
          </div>
        </aside>
      )}

      {/* Savings Breakdown Chart */}
      <SavingsChart analysis={analysis} />

      {/* Per-Line Breakdown & Top 3 Options */}
      <section aria-labelledby="line-breakdown-heading" className="space-y-6">
        <h3
          id="line-breakdown-heading"
          className="text-xl font-bold tracking-tight text-slate-900"
        >
          Per-Line Recommendations &amp; Top 3 Model Options
        </h3>

        {lines.map((line) => (
          <article
            key={line.lineId}
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5"
          >
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  {line.lineName}
                </h4>
                <p className="mt-1 text-sm text-slate-700">{line.reason}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono-nums text-sm">
                <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-800">
                  {line.currentModel.displayName}:{" "}
                  {formatUsd(line.currentMonthlyCost)}/mo
                </span>
                <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 font-bold text-emerald-900">
                  {line.targetModel.displayName}:{" "}
                  {formatUsd(line.afterRoutingCost)}/mo
                </span>
                <span className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white">
                  Save {formatUsd(line.selfServeMonthlySavings)}/mo
                </span>
              </div>
            </div>

            {/* Lever pills */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-600">Downgrade</p>
                <p className="mt-0.5 font-mono-nums text-sm font-bold text-slate-900">
                  -{formatUsd(line.downgradeSavings)}/mo
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-600">Prompt Cache</p>
                <p className="mt-0.5 font-mono-nums text-sm font-bold text-slate-900">
                  -{formatUsd(line.cachingSavings)}/mo
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-600">Batch / Off-Peak</p>
                <p className="mt-0.5 font-mono-nums text-sm font-bold text-slate-900">
                  -{formatUsd(line.batchSavings)}/mo
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-600">
                  Routing ({Math.round(line.routingSplitShare * 100)}%)
                </p>
                <p className="mt-0.5 font-mono-nums text-sm font-bold text-slate-900">
                  -{formatUsd(line.routingSavings)}/mo
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/80 p-3">
                <p className="text-xs text-emerald-900">+20% Meterline</p>
                <p className="mt-0.5 font-mono-nums text-sm font-bold text-emerald-900">
                  -{formatUsd(line.committedCapacitySavings)}/mo
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              <strong className="text-slate-800">Caching rule:</strong>{" "}
              {line.cachingNote}
              {line.routedSmallModel && line.routingSplitShare > 0 && (
                <>
                  {" "}
                  • <strong className="text-slate-800">Router split:</strong>{" "}
                  {Math.round(line.routingSplitShare * 100)}% of easy queries
                  offloaded to {line.routedSmallModel.displayName}.
                </>
              )}
            </p>

            {/* Top 3 qualifying models comparison */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                    <th className="py-2 pr-3 font-semibold">Top Qualifying Model</th>
                    <th className="py-2 px-3 font-semibold">Tier</th>
                    <th className="py-2 px-3 font-semibold">Est. Monthly</th>
                    <th className="py-2 px-3 font-semibold">Savings vs Current</th>
                    <th className="py-2 pl-3 font-semibold">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {line.topThreeOptions.map((opt, idx) => (
                    <tr key={opt.modelId} className={idx === 0 ? "bg-emerald-50/40" : ""}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {opt.displayName}
                        <span className="block text-xs font-normal text-slate-600">
                          {opt.providerLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold uppercase text-slate-700">
                          {opt.qualityTier}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-semibold text-slate-900">
                        {formatUsd(opt.estimatedMonthlyCost)}/mo
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-semibold text-emerald-800">
                        {opt.monthlySavingsVsCurrent > 0
                          ? `-${formatUsd(opt.monthlySavingsVsCurrent)}/mo`
                          : "Baseline"}
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-slate-700 max-w-md">
                        {opt.tradeOff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </section>

      {/* Methodology transparency */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-xs text-slate-700 space-y-2">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>Deterministic Methodology &amp; Official Price Traceability</span>
        </div>
        <ul className="list-disc pl-5 space-y-1">
          {analysis.methodologyNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
        <p className="pt-1 text-slate-600">
          Every rate traces directly to provider pricing pages (checked Dec 17,
          2026).{" "}
          <a
            href="https://openai.com/api/pricing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 underline hover:text-slate-900"
          >
            OpenAI <ExternalLink className="h-3 w-3" />
          </a>{" "}
          ·{" "}
          <a
            href="https://platform.claude.com/docs/en/about-claude/pricing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 underline hover:text-slate-900"
          >
            Anthropic <ExternalLink className="h-3 w-3" />
          </a>{" "}
          ·{" "}
          <a
            href="https://ai.google.dev/gemini-api/docs/pricing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 underline hover:text-slate-900"
          >
            Gemini <ExternalLink className="h-3 w-3" />
          </a>{" "}
          ·{" "}
          <a
            href="https://mistral.ai/pricing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 underline hover:text-slate-900"
          >
            Mistral <ExternalLink className="h-3 w-3" />
          </a>{" "}
          ·{" "}
          <a
            href="https://api-docs.deepseek.com/quick_start/pricing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 underline hover:text-slate-900"
          >
            DeepSeek <ExternalLink className="h-3 w-3" />
          </a>{" "}
          ·{" "}
          <a
            href="https://www.together.ai/pricing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 underline hover:text-slate-900"
          >
            Together AI <ExternalLink className="h-3 w-3" />
          </a>
        </p>
      </section>

      {!isPublicShare && (
        <LeadCaptureForm
          reportId={reportId}
          recommendationTier={recommendationTier}
          annualSavings={totals.totalWithMeterlineAnnualSavings}
        />
      )}
    </div>
  );
}
