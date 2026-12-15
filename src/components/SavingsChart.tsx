import type { CostAnalysisResult } from "@/lib/types";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

interface SavingsChartProps {
  analysis: CostAnalysisResult;
}

export function SavingsChart({ analysis }: SavingsChartProps) {
  const { totals } = analysis;
  const baseline = Math.max(totals.currentMonthlySpend, 0.01);

  const levers = [
    {
      key: "downgrade",
      label: "1. Model Downgrade",
      sublabel: "Switch to cheapest qualifying model for task & quality tier",
      amount: totals.leverTotals.downgrade,
      barClass: "bg-emerald-700",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    {
      key: "caching",
      label: "2. Prompt Caching",
      sublabel: "Applied to target model prefix (90% warm hit assumption)",
      amount: totals.leverTotals.caching,
      barClass: "bg-teal-600",
      badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
    },
    {
      key: "batch",
      label: "3. Batch / Off-Peak",
      sublabel: "50% off remaining cost on traffic deferrable up to 24h",
      amount: totals.leverTotals.batch,
      barClass: "bg-sky-700",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    },
    {
      key: "routing",
      label: "4. Complexity Routing",
      sublabel: "Offload easy turns to smallest qualifying model",
      amount: totals.leverTotals.routing,
      barClass: "bg-indigo-700",
      badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    },
    {
      key: "committed",
      label: "5. Meterline Committed (20%)",
      sublabel: "Flat 20% off residual spend via Meterline gateway",
      amount: totals.leverTotals.committedCapacity,
      barClass: "bg-slate-800",
      badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    },
  ];

  const totalSaved = totals.totalWithMeterlineMonthlySavings;
  const remainingPct = Math.max(
    0,
    Math.min(100, (totals.withMeterlineMonthlySpend / baseline) * 100),
  );

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3
            id="lever-chart-heading"
            className="text-lg font-bold tracking-tight text-slate-900"
          >
            Savings Breakdown by Optimization Lever
          </h3>
          <p className="text-sm text-slate-600">
            Applied sequentially on remaining spend — zero double-counting across levers.
          </p>
        </div>
        <p className="font-mono-nums text-sm font-semibold text-emerald-800">
          Total potential reduction:{" "}
          {Math.round((totalSaved / baseline) * 100)}% ({formatUsd(totalSaved)}/mo)
        </p>
      </div>

      {/* Stacked proportion bar */}
      <div className="mt-5" aria-label="Stacked proportion of monthly spend vs savings">
        <div className="flex h-6 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          <div
            style={{ width: `${remainingPct}%` }}
            className="bg-slate-300 transition-all"
            title={`Remaining spend with Meterline: ${formatUsd(totals.withMeterlineMonthlySpend)}/mo`}
          />
          {levers.map((lever) => {
            const pct = Math.max(0, (lever.amount / baseline) * 100);
            if (pct <= 0.1) return null;
            return (
              <div
                key={lever.key}
                style={{ width: `${pct}%` }}
                className={`${lever.barClass} transition-all`}
                title={`${lever.label}: ${formatUsd(lever.amount)}/mo`}
              />
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Remaining spend after optimization:{" "}
            <strong className="font-mono-nums text-slate-900">
              {formatUsd(totals.withMeterlineMonthlySpend)}/mo
            </strong>
          </span>
          <span>
            Baseline spend:{" "}
            <strong className="font-mono-nums text-slate-900">
              {formatUsd(totals.currentMonthlySpend)}/mo
            </strong>
          </span>
        </div>
      </div>

      {/* Per-lever horizontal bars */}
      <div className="mt-6 space-y-4">
        {levers.map((lever) => {
          const shareOfBaseline = Math.min(
            100,
            Math.max(0, (lever.amount / baseline) * 100),
          );
          return (
            <div key={lever.key} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-slate-900">
                    {lever.label}
                  </span>
                  <span className="ml-2 text-xs text-slate-600">
                    {lever.sublabel}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono-nums text-xs font-semibold ${lever.badgeClass}`}
                  >
                    -{formatUsd(lever.amount)}/mo ({Math.round(shareOfBaseline)}%)
                  </span>
                </div>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={lever.label}
                aria-valuenow={Math.round(shareOfBaseline)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  style={{ width: `${shareOfBaseline}%` }}
                  className={`h-full rounded-full ${lever.barClass}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
