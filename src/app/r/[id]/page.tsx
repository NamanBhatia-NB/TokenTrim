import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultsView } from "@/components/ResultsView";
import { getPublicReportById } from "@/lib/db";

interface SharePageProps {
  params: Promise<{ id: string }>;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: "Report Not Found",
      description: "This TokenTrim LLM cost optimization report does not exist.",
    };
  }

  const annual = formatUsd(report.analysis.totals.totalWithMeterlineAnnualSavings);
  const current = formatUsd(report.analysis.totals.currentMonthlySpend);
  const optimized = formatUsd(
    report.analysis.totals.withMeterlineMonthlySpend,
  );

  const title = `${annual}/yr LLM Savings Identified`;
  const description = `Monthly LLM spend reduced from ${current}/mo to ${optimized}/mo across ${report.analysis.lines.length} workload line(s).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      images: [`/r/${id}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/r/${id}/opengraph-image`],
    },
  };
}

export default async function PublicShareReportPage({
  params,
}: SharePageProps) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <Link href="/" className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 font-mono-nums font-bold text-lg"
          >
            TT
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">
              TokenTrim{" "}
              <span className="font-medium text-slate-600 text-sm">
                by Meterline
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Shared Public Report #{report.id} · PII Stripped
            </p>
          </div>
        </Link>

        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
          Created {new Date(report.createdAt).toISOString().slice(0, 10)}
        </span>
      </header>

      <ResultsView
        analysis={report.analysis}
        reportId={report.id}
        isPublicShare
      />
    </main>
  );
}
