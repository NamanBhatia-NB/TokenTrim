"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Bot,
  PowerOff,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { analyzeWorkload } from "@/lib/cost-engine";
import { DEFAULT_MANUAL_LINES, PRESET_DESCRIPTIONS } from "@/lib/defaults";
import { MAX_INTAKE_DESCRIPTION_CHARS } from "@/lib/intake-schema";
import type { CostAnalysisResult, WorkloadLineInput } from "@/lib/types";
import { ResultsView } from "./ResultsView";
import { WorkloadForm } from "./WorkloadForm";

const STORAGE_KEY = "tokentrim:workload:v1";
const STORAGE_EVENT = "tokentrim-storage";

interface StoredState {
  aiEnabled: boolean;
  mode: "intake" | "manual";
  description: string;
  lines: WorkloadLineInput[];
  assumptionsNote: string | null;
}

const DEFAULT_STORED_STATE: StoredState = {
  aiEnabled: true,
  mode: "intake",
  description: PRESET_DESCRIPTIONS[0].text,
  lines: DEFAULT_MANUAL_LINES,
  assumptionsNote: null,
};

function subscribeToStorage(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getStorageSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerSnapshot(): string | null {
  return null;
}

function persistState(next: StoredState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function TokenTrimApp() {
  const rawStored = useSyncExternalStore(
    subscribeToStorage,
    getStorageSnapshot,
    getServerSnapshot,
  );

  const state = useMemo<StoredState>(() => {
    if (!rawStored) return DEFAULT_STORED_STATE;
    try {
      const parsed = JSON.parse(rawStored) as Partial<StoredState>;
      return {
        aiEnabled:
          typeof parsed.aiEnabled === "boolean"
            ? parsed.aiEnabled
            : DEFAULT_STORED_STATE.aiEnabled,
        mode:
          parsed.mode === "intake" || parsed.mode === "manual"
            ? parsed.mode
            : DEFAULT_STORED_STATE.mode,
        description:
          typeof parsed.description === "string"
            ? parsed.description
            : DEFAULT_STORED_STATE.description,
        lines:
          Array.isArray(parsed.lines) && parsed.lines.length > 0
            ? parsed.lines
            : DEFAULT_STORED_STATE.lines,
        assumptionsNote:
          typeof parsed.assumptionsNote === "string"
            ? parsed.assumptionsNote
            : null,
      };
    } catch {
      return DEFAULT_STORED_STATE;
    }
  }, [rawStored]);

  const { aiEnabled, mode, description, lines, assumptionsNote } = state;

  const [extracting, setExtracting] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: "warning" | "info";
    text: string;
  } | null>(null);

  const [calculating, setCalculating] = useState(false);
  const [analysis, setAnalysis] = useState<CostAnalysisResult | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [calcWarning, setCalcWarning] = useState<string | null>(null);

  function updateStored(patch: Partial<StoredState>) {
    persistState({ ...state, ...patch });
  }

  function handleToggleAi(nextEnabled: boolean) {
    if (!nextEnabled) {
      updateStored({ aiEnabled: false, mode: "manual" });
      setIntakeNotice({
        type: "info",
        text: "AI intake is turned off. Using the deterministic manual workload builder.",
      });
    } else {
      updateStored({ aiEnabled: true });
      setIntakeNotice(null);
    }
  }

  function handleReset() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore
    }
    setIntakeNotice(null);
    setAnalysis(null);
    setReportId(null);
    setCalcWarning(null);
  }

  async function handleExtract() {
    if (!aiEnabled) {
      updateStored({ mode: "manual" });
      return;
    }
    if (description.trim().length < 10) {
      setIntakeNotice({
        type: "warning",
        text: "Please enter at least 10 characters describing your LLM usage.",
      });
      return;
    }

    setExtracting(true);
    setIntakeNotice(null);
    setAnalysis(null);
    setReportId(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        lines?: WorkloadLineInput[];
        assumptionsNote?: string;
        fallback?: boolean;
        message?: string;
        error?: string;
      };

      if (data.ok && Array.isArray(data.lines) && data.lines.length > 0) {
        updateStored({
          lines: data.lines,
          assumptionsNote: data.assumptionsNote || null,
          mode: "manual",
        });
        setIntakeNotice({
          type: "info",
          text: "Extracted workload lines below. Review and adjust any Inferred fields before calculating.",
        });
      } else {
        updateStored({ assumptionsNote: null, mode: "manual" });
        setIntakeNotice({
          type: "warning",
          text:
            data.message ||
            data.error ||
            "AI intake could not parse that description. Switched to the manual workload form.",
        });
      }
    } catch {
      updateStored({ mode: "manual" });
      setIntakeNotice({
        type: "warning",
        text: "Network error reaching AI intake. Switched to the manual workload builder.",
      });
    } finally {
      setExtracting(false);
    }
  }

  async function handleCalculate() {
    setCalculating(true);
    setCalcWarning(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        id?: string | null;
        persisted?: boolean;
        analysis?: CostAnalysisResult;
        warning?: string;
        error?: string;
      };

      if (res.ok && data.ok && data.analysis) {
        setAnalysis(data.analysis);
        setReportId(data.id ?? null);
        if (data.warning) setCalcWarning(data.warning);
      } else {
        const fallbackAnalysis = analyzeWorkload(lines);
        setAnalysis(fallbackAnalysis);
        setReportId(null);
        setCalcWarning(
          data.error ||
            "Calculated locally because the report storage endpoint was unreachable.",
        );
      }
    } catch {
      const fallbackAnalysis = analyzeWorkload(lines);
      setAnalysis(fallbackAnalysis);
      setReportId(null);
      setCalcWarning(
        "Calculated locally because the report storage endpoint was unreachable.",
      );
    } finally {
      setCalculating(false);
    }
  }

  const hasInferredFields = lines.some(
    (l) => Array.isArray(l.inferredFields) && l.inferredFields.length > 0,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      {/* Top Navigation & Brand */}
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleToggleAi(!aiEnabled)}
            aria-pressed={!aiEnabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              aiEnabled
                ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                : "border-amber-300 bg-amber-50 text-amber-950"
            }`}
          >
            {aiEnabled ? (
              <>
                <Bot className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                AI Intake: On (Turn off)
              </>
            ) : (
              <>
                <PowerOff className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                AI Off (Manual Mode)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset form
          </button>
        </div>
      </header>

      {/* Hero Section */}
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

      {/* Mode Tabs */}
      <div className="space-y-6">
        <div
          role="tablist"
          aria-label="Workload entry mode"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === "intake"}
            disabled={!aiEnabled}
            onClick={() => updateStored({ mode: "intake" })}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              mode === "intake" && aiEnabled
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Plain-English Intake (AI)
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === "manual"}
            onClick={() => updateStored({ mode: "manual" })}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              mode === "manual"
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Manual Workload Builder ({lines.length}{" "}
            {lines.length === 1 ? "line" : "lines"})
          </button>
        </div>

        {intakeNotice && (
          <div
            role={intakeNotice.type === "warning" ? "alert" : "status"}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              intakeNotice.type === "warning"
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-emerald-200 bg-emerald-50 text-emerald-950"
            }`}
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{intakeNotice.text}</span>
          </div>
        )}

        {/* Plain-English Intake Panel */}
        {mode === "intake" && aiEnabled && (
          <section
            aria-labelledby="intake-heading"
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2
                  id="intake-heading"
                  className="text-lg font-bold text-slate-900"
                >
                  Describe your LLM workload in plain English
                </h2>
                <p className="text-sm text-slate-600">
                  Gemini extracts structured lines and marks any inferred token
                  estimates for your review before calculating.
                </p>
              </div>
              <span className="font-mono-nums text-xs text-slate-600">
                {description.length} / {MAX_INTAKE_DESCRIPTION_CHARS} chars
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {PRESET_DESCRIPTIONS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateStored({ description: preset.text })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Try: {preset.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="plain-english-input" className="sr-only">
                Plain-English LLM workload description
              </label>
              <textarea
                id="plain-english-input"
                rows={4}
                maxLength={MAX_INTAKE_DESCRIPTION_CHARS}
                value={description}
                onChange={(e) => updateStored({ description: e.target.value })}
                placeholder='e.g. "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => updateStored({ mode: "manual" })}
                className="text-xs font-semibold text-slate-700 underline hover:text-slate-900"
              >
                Skip AI and enter numbers manually
              </button>

              <button
                type="button"
                onClick={handleExtract}
                disabled={extracting}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                {extracting
                  ? "Extracting Workload..."
                  : "Extract Workload for Review"}
              </button>
            </div>
          </section>
        )}

        {/* Manual / Review Workload Builder */}
        {mode === "manual" && (
          <WorkloadForm
            lines={lines}
            onChange={(nextLines) => {
              updateStored({ lines: nextLines });
              setAnalysis(null);
              setReportId(null);
            }}
            onCalculate={handleCalculate}
            calculating={calculating}
            hasInferredFields={hasInferredFields}
            assumptionsNote={assumptionsNote}
          />
        )}
      </div>

      {/* Calculation warning if DB missing */}
      {calcWarning && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          {calcWarning}
        </div>
      )}

      {/* Results Dashboard */}
      {analysis && <ResultsView analysis={analysis} reportId={reportId} />}

      {/* Footer */}
      <footer className="border-t border-slate-200 pt-8 pb-12 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-4">
        <p>
          <strong>TokenTrim by Meterline</strong> — Deterministic cost engine
          with zero AI in calculations.
        </p>
        <p>
          Public share links strip email &amp; company info automatically.
        </p>
      </footer>
    </div>
  );
}
