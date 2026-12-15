"use client";

import { Plus, Trash2, CopyPlus, Sparkles } from "lucide-react";
import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
  getModelById,
} from "@/lib/models";
import type {
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLineInput,
} from "@/lib/types";

interface WorkloadFormProps {
  lines: WorkloadLineInput[];
  onChange: (nextLines: WorkloadLineInput[]) => void;
  onCalculate: () => void;
  calculating: boolean;
  hasInferredFields: boolean;
  assumptionsNote?: string | null;
}

const PROVIDER_ORDER: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
];

function InferredBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
      Inferred
    </span>
  );
}

export function WorkloadForm({
  lines,
  onChange,
  onCalculate,
  calculating,
  hasInferredFields,
  assumptionsNote,
}: WorkloadFormProps) {
  function updateLine(index: number, patch: Partial<WorkloadLineInput>) {
    const next = lines.map((line, i) => {
      if (i !== index) return line;
      const updatedKeys = Object.keys(patch);
      const remainingInferred = (line.inferredFields ?? []).filter(
        (field) => !updatedKeys.includes(field),
      );
      return {
        ...line,
        ...patch,
        inferredFields: remainingInferred,
      };
    });
    onChange(next);
  }

  function addLine() {
    if (lines.length >= 12) return;
    onChange([
      ...lines,
      {
        id: `line-${Date.now()}`,
        name: `Workload Line ${lines.length + 1}`,
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 50_000,
        avgInputTokens: 1200,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.4,
        batchableShare: 0,
      },
    ]);
  }

  function duplicateLine(index: number) {
    if (lines.length >= 12) return;
    const source = lines[index];
    const copy: WorkloadLineInput = {
      ...source,
      id: `line-${Date.now()}-copy`,
      name: `${source.name} (Copy)`,
    };
    const next = [...lines];
    next.splice(index + 1, 0, copy);
    onChange(next);
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    onChange(lines.filter((_, i) => i !== index));
  }

  return (
    <section aria-labelledby="workload-builder-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="workload-builder-heading"
            className="text-xl font-bold tracking-tight text-slate-900"
          >
            {hasInferredFields
              ? "Review & Confirm Extracted Workload"
              : "Configure Workload Lines"}
          </h2>
          <p className="text-sm text-slate-600">
            Add each LLM workflow separately (e.g. live chat vs. nightly batch jobs).
            Your inputs persist automatically across reloads.
          </p>
        </div>

        <button
          type="button"
          onClick={addLine}
          disabled={lines.length >= 12}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add workload line ({lines.length}/12)
        </button>
      </div>

      {hasInferredFields && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-sm text-amber-950"
        >
          <p className="font-semibold">
            Review inferred fields before calculating
          </p>
          <p className="mt-0.5 text-xs text-amber-900">
            Fields tagged{" "}
            <span className="rounded border border-amber-300 bg-amber-100 px-1 font-semibold">
              Inferred
            </span>{" "}
            were estimated from your description. Edit any number below, then click{" "}
            <strong>Calculate Cost Breakdown</strong>.
            {assumptionsNote ? ` Note: ${assumptionsNote}` : ""}
          </p>
        </div>
      )}

      <div className="space-y-4">
        {lines.map((line, index) => {
          const model = getModelById(line.modelId);
          const inferred = new Set(line.inferredFields ?? []);
          const estimatedPrefixTokens = Math.round(
            line.avgInputTokens * line.repeatedPrefixShare,
          );
          const cacheEligible =
            model.cachedInputPer1M !== null &&
            estimatedPrefixTokens >= model.minCachePrefixTokens &&
            line.repeatedPrefixShare > 0;

          return (
            <div
              key={line.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="flex items-center">
                    <label htmlFor={`${line.id}-name`} className="sr-only">
                      Workload line name
                    </label>
                    <input
                      id={`${line.id}-name`}
                      type="text"
                      value={line.name}
                      onChange={(e) =>
                        updateLine(index, { name: e.target.value })
                      }
                      maxLength={80}
                      className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-bold text-slate-900 hover:border-slate-300 focus:border-emerald-700 focus:bg-white focus:outline-none"
                    />
                    <InferredBadge show={inferred.has("name")} />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => duplicateLine(index)}
                    disabled={lines.length >= 12}
                    aria-label={`Duplicate ${line.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLine(index)}
                    disabled={lines.length <= 1}
                    aria-label={`Remove ${line.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* Model selector */}
                <div className="lg:col-span-2">
                  <label
                    htmlFor={`${line.id}-model`}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Current Provider &amp; Model
                    <InferredBadge show={inferred.has("modelId")} />
                  </label>
                  <select
                    id={`${line.id}-model`}
                    value={line.modelId}
                    onChange={(e) =>
                      updateLine(index, { modelId: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  >
                    {PROVIDER_ORDER.map((provider) => (
                      <optgroup
                        key={provider}
                        label={PROVIDER_LABELS[provider]}
                      >
                        {MODEL_CATALOG.filter(
                          (m) => m.provider === provider,
                        ).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.displayName} ({m.scale}) — ${m.inputPer1M}/$
                            {m.outputPer1M} per 1M
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-600">
                    List price:{" "}
                    <span className="font-mono-nums font-semibold">
                      ${model.inputPer1M}/1M in · ${model.outputPer1M}/1M out
                    </span>
                    {model.cachedInputPer1M !== null
                      ? ` · Cache read $${model.cachedInputPer1M}/1M`
                      : " · No prompt caching"}
                  </p>
                </div>

                {/* Requests/mo */}
                <div>
                  <label
                    htmlFor={`${line.id}-reqs`}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Requests per month
                    <InferredBadge show={inferred.has("requestsPerMonth")} />
                  </label>
                  <input
                    id={`${line.id}-reqs`}
                    type="number"
                    min={1}
                    max={1_000_000_000}
                    value={line.requestsPerMonth}
                    onChange={(e) =>
                      updateLine(index, {
                        requestsPerMonth: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono-nums text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                {/* Avg Input Tokens */}
                <div>
                  <label
                    htmlFor={`${line.id}-in`}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Avg input tokens / request
                    <InferredBadge show={inferred.has("avgInputTokens")} />
                  </label>
                  <input
                    id={`${line.id}-in`}
                    type="number"
                    min={1}
                    max={1_000_000}
                    value={line.avgInputTokens}
                    onChange={(e) =>
                      updateLine(index, {
                        avgInputTokens: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono-nums text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                {/* Avg Output Tokens */}
                <div>
                  <label
                    htmlFor={`${line.id}-out`}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Avg output tokens / request
                    <InferredBadge show={inferred.has("avgOutputTokens")} />
                  </label>
                  <input
                    id={`${line.id}-out`}
                    type="number"
                    min={0}
                    max={500_000}
                    value={line.avgOutputTokens}
                    onChange={(e) =>
                      updateLine(index, {
                        avgOutputTokens: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono-nums text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                {/* Task Type */}
                <div>
                  <label
                    htmlFor={`${line.id}-task`}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Task type
                    <InferredBadge show={inferred.has("taskType")} />
                  </label>
                  <select
                    id={`${line.id}-task`}
                    value={line.taskType}
                    onChange={(e) =>
                      updateLine(index, {
                        taskType: e.target.value as TaskType,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  >
                    {Object.entries(TASK_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quality Requirement */}
                <div>
                  <label
                    htmlFor={`${line.id}-quality`}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Quality requirement
                    <InferredBadge show={inferred.has("qualityRequirement")} />
                  </label>
                  <select
                    id={`${line.id}-quality`}
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateLine(index, {
                        qualityRequirement: e.target
                          .value as QualityRequirement,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  >
                    {Object.entries(QUALITY_REQUIREMENT_LABELS).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                {/* Repeated Prefix % */}
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`${line.id}-prefix`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      Repeated prompt prefix
                      <InferredBadge
                        show={inferred.has("repeatedPrefixShare")}
                      />
                    </label>
                    <span className="font-mono-nums text-xs font-bold text-slate-900">
                      {Math.round(line.repeatedPrefixShare * 100)}%
                    </span>
                  </div>
                  <input
                    id={`${line.id}-prefix`}
                    type="range"
                    min={0}
                    max={95}
                    step={5}
                    value={Math.round(line.repeatedPrefixShare * 100)}
                    onChange={(e) =>
                      updateLine(index, {
                        repeatedPrefixShare: Number(e.target.value) / 100,
                      })
                    }
                    className="mt-2.5 w-full accent-emerald-700"
                  />
                  <p className="mt-1 text-[11px] text-slate-600">
                    ~{estimatedPrefixTokens.toLocaleString()} tokens repeated{" "}
                    {model.cachedInputPer1M === null
                      ? "(current model lacks cache)"
                      : cacheEligible
                        ? "(meets cache threshold)"
                        : `(needs >=${model.minCachePrefixTokens} tok on current model)`}
                  </p>
                </div>

                {/* Batchable % */}
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`${line.id}-batch`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      Can wait up to 24h (batch)
                      <InferredBadge show={inferred.has("batchableShare")} />
                    </label>
                    <span className="font-mono-nums text-xs font-bold text-slate-900">
                      {Math.round(line.batchableShare * 100)}%
                    </span>
                  </div>
                  <input
                    id={`${line.id}-batch`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(line.batchableShare * 100)}
                    onChange={(e) =>
                      updateLine(index, {
                        batchableShare: Number(e.target.value) / 100,
                      })
                    }
                    className="mt-2.5 w-full accent-emerald-700"
                  />
                  <p className="mt-1 text-[11px] text-slate-600">
                    {line.batchableShare > 0
                      ? "Eligible for 50% async batch / off-peak discount"
                      : "Real-time synchronous traffic"}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-xs text-slate-600">
          100% deterministic math runs on our cost engine using published Dec
          2026 token prices. Zero LLM guessing in numbers.
        </p>
        <button
          type="button"
          onClick={onCalculate}
          disabled={calculating}
          className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
        >
          {calculating
            ? "Calculating & Creating Share Link..."
            : "Calculate Cost Breakdown"}
        </button>
      </div>
    </section>
  );
}
