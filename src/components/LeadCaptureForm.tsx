"use client";

import { useState } from "react";
import { Check, Copy, Mail, PhoneCall, Bell } from "lucide-react";

interface LeadCaptureFormProps {
  reportId: string | null;
  recommendationTier:
    | "high_savings_meterline"
    | "moderate_savings"
    | "already_efficient";
  annualSavings: number;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function LeadCaptureForm({
  reportId,
  recommendationTier,
  annualSavings,
}: LeadCaptureFormProps) {
  const defaultLeadType =
    recommendationTier === "high_savings_meterline"
      ? "meterline_call"
      : recommendationTier === "already_efficient"
        ? "price_alert"
        : "save_report";

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState<
    "under_500" | "500_2500" | "2500_10000" | "over_10000" | "unsure"
  >("unsure");
  const [leadType, setLeadType] = useState<
    "save_report" | "meterline_call" | "price_alert"
  >(defaultLeadType);
  const [website, setWebsite] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const shareUrl =
    reportId && typeof window !== "undefined"
      ? `${window.location.origin}/r/${reportId}`
      : reportId
        ? `/r/${reportId}`
        : null;

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportId) {
      setErrorMsg(
        "Database persistence is not configured on this instance yet (missing DATABASE_URL).",
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          email,
          companyName,
          role,
          monthlySpendBand,
          leadType,
          website,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        emailSent?: boolean;
        emailNote?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Could not save report right now.");
      } else {
        setSuccessMsg(
          data.emailSent
            ? `Report saved and emailed to ${email}. Your public share link excludes your email and company name.`
            : data.emailNote || "Saved successfully.",
        );
      }
    } catch {
      setErrorMsg("Network error while saving lead. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const heading =
    recommendationTier === "high_savings_meterline"
      ? `Capture ${formatUsd(annualSavings)}/yr — save report & book Meterline review`
      : recommendationTier === "already_efficient"
        ? "Get notified when provider prices drop for your stack"
        : "Save & email this report link";

  const ctaText =
    recommendationTier === "high_savings_meterline"
      ? "Email Report & Request Meterline Call"
      : recommendationTier === "already_efficient"
        ? "Tell Me When Prices Drop"
        : "Email My Report Link";

  return (
    <section
      id="save-report"
      aria-labelledby="save-report-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            {recommendationTier === "high_savings_meterline" ? (
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
            ) : recommendationTier === "already_efficient" ? (
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {recommendationTier === "high_savings_meterline"
                ? "High-Savings Stack (>$1,000/mo)"
                : recommendationTier === "already_efficient"
                  ? "Already-Lean Stack"
                  : "Save & Share"}
            </span>
          </div>
          <h3
            id="save-report-heading"
            className="text-xl font-bold tracking-tight text-slate-900"
          >
            {heading}
          </h3>
          <p className="text-sm text-slate-600">
            No account needed. Your public report link strips your email and
            company name completely so you can share numbers safely with your
            team.
          </p>

          {shareUrl && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <span className="truncate font-mono-nums text-xs text-slate-700">
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy public link
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full max-w-lg space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          {/* Honeypot anti-bot field */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="lead-website">Website</label>
            <input
              id="lead-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="lead-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Work or personal email <span className="text-rose-700">*</span>
            </label>
            <input
              id="lead-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@company.com"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-semibold text-slate-700"
              >
                Company (optional)
              </label>
              <input
                id="lead-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme AI"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-xs font-semibold text-slate-700"
              >
                Role (optional)
              </label>
              <input
                id="lead-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="CTO / Staff Engineer"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-spend-band"
                className="block text-xs font-semibold text-slate-700"
              >
                Monthly LLM spend band
              </label>
              <select
                id="lead-spend-band"
                value={monthlySpendBand}
                onChange={(e) =>
                  setMonthlySpendBand(
                    e.target.value as typeof monthlySpendBand,
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              >
                <option value="unsure">Prefer not to say</option>
                <option value="under_500">Under $500/mo</option>
                <option value="500_2500">$500 – $2,500/mo</option>
                <option value="2500_10000">$2,500 – $10,000/mo</option>
                <option value="over_10000">$10,000+/mo</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="lead-intent"
                className="block text-xs font-semibold text-slate-700"
              >
                Follow-up option
              </label>
              <select
                id="lead-intent"
                value={leadType}
                onChange={(e) =>
                  setLeadType(e.target.value as typeof leadType)
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              >
                <option value="save_report">Just email me the report</option>
                <option value="meterline_call">
                  Book Meterline capacity & routing call
                </option>
                <option value="price_alert">
                  Alert me when model prices drop
                </option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !reportId}
            className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
          >
            {submitting ? "Saving & Sending..." : ctaText}
          </button>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
            >
              {successMsg}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
