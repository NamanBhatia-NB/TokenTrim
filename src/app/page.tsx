import { TokenTrimApp } from "@/components/TokenTrimApp";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      {/* Static Server-Rendered Brand Header for Instant Mobile LCP */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 font-mono-nums font-bold text-lg shadow-xs"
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
              Deterministic LLM Cost Optimizer · 6 Providers · Verified Dec 2026
            </p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
          Zero AI in Cost Math
        </span>
      </header>

      {/* Static Server-Rendered Hero Section */}
      <section className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
          Free Audit · No Login Required · Email Only If You Want to Save
        </div>
        <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl leading-[1.1]">
          Cut your LLM API bill without rewriting your app.
        </h1>
        <p className="max-w-2xl text-base text-slate-700 sm:text-lg">
          Describe your workload in plain English or enter volumes manually. Get
          instant model downgrades, caching, batch, and routing math.
        </p>
      </section>

      <TokenTrimApp />

      <footer className="border-t border-slate-200 pt-8 pb-12 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-4">
        <p>
          <strong>TokenTrim by Meterline</strong> — Deterministic cost engine
          with zero AI in calculations.
        </p>
        <p>
          Public share links strip email &amp; company info automatically.
        </p>
      </footer>
    </main>
  );
}
