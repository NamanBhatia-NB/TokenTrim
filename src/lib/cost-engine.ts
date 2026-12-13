import { MODEL_CATALOG, getModelById } from "./models";
import type {
  CostAnalysisResult,
  LineCostBreakdown,
  ModelOptionComparison,
  ModelPricing,
  QualityRequirement,
  TaskQualityTier,
  TaskType,
  WorkloadLineInput,
} from "./types";

/** Assumed steady-state cache hit ratio for repeated prefixes in production (90% hit, 10% cold/TTL refresh). */
export const CACHE_WARM_HIT_RATE = 0.9;

/** Flat Meterline committed-capacity discount applied on top of post-optimization list spend. */
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

/**
 * Conservative share of real-time requests that a complexity router can safely offload
 * to the cheapest qualifying `efficient` model when the primary line remains on `frontier` or `strong`.
 *
 * Rationale: Production conversational, RAG, and ticket pipelines contain 10-40% trivial turns
 * (greetings, yes/no checks, schema formatting, single-entity lookups) that do not require frontier reasoning.
 * When qualityRequirement is already `cheapest_that_works`, Step 1 already moves 100% of traffic to the
 * smallest model, so routing share is 0% (no double counting).
 */
export const ROUTING_EASY_SPLIT: Record<
  QualityRequirement,
  Record<TaskType, number>
> = {
  cheapest_that_works: {
    chat: 0,
    classification_extraction: 0,
    summarisation: 0,
    code_generation: 0,
    rag_qa: 0,
    agentic_multi_step: 0,
  },
  good_enough: {
    chat: 0.35,
    classification_extraction: 0.4,
    summarisation: 0.3,
    code_generation: 0.2,
    rag_qa: 0.35,
    agentic_multi_step: 0.25,
  },
  must_stay_frontier: {
    chat: 0.2,
    classification_extraction: 0.25,
    summarisation: 0.15,
    code_generation: 0.1,
    rag_qa: 0.2,
    agentic_multi_step: 0.15,
  },
};

export function tierMeetsRequirement(
  tier: TaskQualityTier,
  requirement: QualityRequirement,
): boolean {
  if (tier === "unsuitable") return false;
  if (requirement === "must_stay_frontier") return tier === "frontier";
  if (requirement === "good_enough") return tier === "frontier" || tier === "strong";
  return tier === "frontier" || tier === "strong" || tier === "efficient";
}

function clampShare(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.min(1, Math.max(0, val));
}

function roundUSD(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function computeBaseMonthlyCost(
  model: ModelPricing,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const inputM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return inputM * model.inputPer1M + outputM * model.outputPer1M;
}

interface CacheEvaluation {
  costAfterCache: number;
  eligible: boolean;
  reason: string;
}

function evaluatePromptCaching(
  model: ModelPricing,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
): CacheEvaluation {
  const baseCost = computeBaseMonthlyCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
  );
  const share = clampShare(repeatedPrefixShare);

  if (share <= 0) {
    return {
      costAfterCache: baseCost,
      eligible: false,
      reason: "No repeated prefix configured (0%).",
    };
  }

  if (model.cachedInputPer1M === null) {
    return {
      costAfterCache: baseCost,
      eligible: false,
      reason: `${model.displayName} does not publish prefix caching rates on this endpoint.`,
    };
  }

  const repeatedTokensPerReq = avgInputTokens * share;
  if (repeatedTokensPerReq < model.minCachePrefixTokens) {
    return {
      costAfterCache: baseCost,
      eligible: false,
      reason: `Repeated prefix (${Math.round(repeatedTokensPerReq)} tok) is below ${model.displayName}'s ${model.minCachePrefixTokens}-token cache minimum.`,
    };
  }

  const inputM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  const prefixM = inputM * share;
  const uncachedM = inputM - prefixM;

  const missOrWriteRate = model.cacheWritePer1M ?? model.inputPer1M;
  const effectivePrefixRate =
    CACHE_WARM_HIT_RATE * model.cachedInputPer1M +
    (1 - CACHE_WARM_HIT_RATE) * missOrWriteRate;

  if (effectivePrefixRate >= model.inputPer1M) {
    return {
      costAfterCache: baseCost,
      eligible: false,
      reason: "Cache write overhead offsets read savings at current hit assumptions.",
    };
  }

  const costAfterCache =
    uncachedM * model.inputPer1M +
    prefixM * effectivePrefixRate +
    outputM * model.outputPer1M;

  return {
    costAfterCache,
    eligible: true,
    reason: `Caches ${Math.round(share * 100)}% repeated prefix at $${model.cachedInputPer1M}/1M (${Math.round(CACHE_WARM_HIT_RATE * 100)}% warm hit rate).`,
  };
}

function evaluateBatchOnRemaining(
  model: ModelPricing,
  costAfterCache: number,
  baseCost: number,
  batchableShare: number,
): number {
  const share = clampShare(batchableShare);
  if (share <= 0 || model.batchDiscount <= 0) {
    return costAfterCache;
  }

  if (model.batchStacksWithCache) {
    // Batch cuts the remaining post-cache cost of the deferrable traffic share.
    return costAfterCache * (1 - share * model.batchDiscount);
  }

  // When batch does not stack with cache, take the better discount on the batchable slice
  // rather than stacking both (prevents double-counting).
  const cachedUnitCostOnSlice = costAfterCache * share;
  const batchOnlyOnSlice = baseCost * share * (1 - model.batchDiscount);
  const nonBatchSlice = costAfterCache * (1 - share);
  return nonBatchSlice + Math.min(cachedUnitCostOnSlice, batchOnlyOnSlice);
}

/**
 * Evaluates a candidate model using only Step 1..3 (Downgrade, Caching, Batch)
 * so comparisons across top-3 candidate models stay strictly apples-to-apples.
 */
function evaluateModelWithLevers(
  model: ModelPricing,
  line: WorkloadLineInput,
): number {
  const baseCost = computeBaseMonthlyCost(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const cacheEval = evaluatePromptCaching(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare,
  );
  return evaluateBatchOnRemaining(
    model,
    cacheEval.costAfterCache,
    baseCost,
    line.batchableShare,
  );
}

function buildTradeOffNote(
  candidate: ModelPricing,
  currentModel: ModelPricing,
  taskType: TaskType,
): string {
  const tier = candidate.taskTiers[taskType];
  if (candidate.id === currentModel.id) {
    return `Current model (${tier} tier). ${candidate.benchmarkNote}`;
  }
  const cacheNote =
    candidate.cachedInputPer1M !== null
      ? `Supports prefix caching ($${candidate.cachedInputPer1M}/1M)`
      : "No prefix caching";
  return `${tier.toUpperCase()} tier for this task. ${cacheNote}. ${candidate.benchmarkNote}`;
}

export function analyzeWorkloadLine(line: WorkloadLineInput): LineCostBreakdown {
  const currentModel = getModelById(line.modelId);
  const requests = Math.max(1, line.requestsPerMonth);
  const avgIn = Math.max(1, line.avgInputTokens);
  const avgOut = Math.max(0, line.avgOutputTokens);
  const prefixShare = clampShare(line.repeatedPrefixShare);
  const batchShare = clampShare(line.batchableShare);

  const normalizedLine: WorkloadLineInput = {
    ...line,
    requestsPerMonth: requests,
    avgInputTokens: avgIn,
    avgOutputTokens: avgOut,
    repeatedPrefixShare: prefixShare,
    batchableShare: batchShare,
  };

  // STEP 0: Current list spend (uncached, real-time, unrouted)
  const currentMonthlyCost = computeBaseMonthlyCost(
    currentModel,
    requests,
    avgIn,
    avgOut,
  );

  // STEP 1: Model selection among qualifying 24/7 models (off-peak-only SKUs excluded
  // unless traffic is 100% deferrable). Rank by total post-cache/batch monthly cost so
  // `targetModel` always aligns with #1 in `topThreeOptions`.
  const qualifyingModels = MODEL_CATALOG.filter(
    (m) =>
      tierMeetsRequirement(m.taskTiers[line.taskType], line.qualityRequirement) &&
      (!m.requiresOffPeakWindow || batchShare >= 0.999 || m.id === currentModel.id),
  );

  const rankedQualifying = [...qualifyingModels]
    .map((m) => ({
      model: m,
      postLeverCost: evaluateModelWithLevers(m, normalizedLine),
      listCost: computeBaseMonthlyCost(m, requests, avgIn, avgOut),
    }))
    .sort((a, b) => {
      if (Math.abs(a.postLeverCost - b.postLeverCost) > 0.01) {
        return a.postLeverCost - b.postLeverCost;
      }
      return a.listCost - b.listCost;
    });

  const bestQualifying = rankedQualifying[0]?.model ?? currentModel;
  const bestPostLeverCost =
    rankedQualifying[0]?.postLeverCost ??
    evaluateModelWithLevers(currentModel, normalizedLine);
  const currentPostLeverCost = evaluateModelWithLevers(
    currentModel,
    normalizedLine,
  );

  const shouldSwitchModel =
    bestQualifying.id !== currentModel.id &&
    bestPostLeverCost < currentPostLeverCost - 0.005;

  const targetModel = shouldSwitchModel ? bestQualifying : currentModel;
  const targetListCost = computeBaseMonthlyCost(
    targetModel,
    requests,
    avgIn,
    avgOut,
  );

  // Clamp afterDowngradeCost at currentMonthlyCost so pure cache/batch model switches
  // never produce negative downgrade bars while preserving exact telescoping sums.
  const afterDowngradeCost = shouldSwitchModel
    ? Math.min(currentMonthlyCost, targetListCost)
    : currentMonthlyCost;
  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  // STEP 2: Prompt caching evaluated strictly on `targetModel` (NOT `currentModel`)
  const cacheEval = evaluatePromptCaching(
    targetModel,
    requests,
    avgIn,
    avgOut,
    prefixShare,
  );
  const afterCachingCost = Math.min(afterDowngradeCost, cacheEval.costAfterCache);
  const cachingSavings = Math.max(0, afterDowngradeCost - afterCachingCost);

  // STEP 3: Batch / Off-Peak pricing evaluated on remaining `afterCachingCost`
  const afterBatchCost = Math.min(
    afterCachingCost,
    evaluateBatchOnRemaining(
      targetModel,
      afterCachingCost,
      targetListCost,
      batchShare,
    ),
  );
  const batchSavings = Math.max(0, afterCachingCost - afterBatchCost);

  // STEP 4: Complexity routing on remaining spend if targetModel is above smallest usable tier
  const usableSmallCandidates = MODEL_CATALOG.filter(
    (m) =>
      !m.requiresOffPeakWindow &&
      tierMeetsRequirement(m.taskTiers[line.taskType], "cheapest_that_works"),
  ).sort(
    (a, b) =>
      evaluateModelWithLevers(a, normalizedLine) -
      evaluateModelWithLevers(b, normalizedLine),
  );

  const cheapestSmall = usableSmallCandidates[0] ?? null;
  const rawRoutingSplit = ROUTING_EASY_SPLIT[line.qualityRequirement][line.taskType];

  let routingSplitShare = 0;
  let routedSmallModel: ModelPricing | null = null;
  let afterRoutingCost = afterBatchCost;

  if (
    rawRoutingSplit > 0 &&
    cheapestSmall &&
    cheapestSmall.id !== targetModel.id
  ) {
    const smallModelMonthlyAtFull = evaluateModelWithLevers(
      cheapestSmall,
      normalizedLine,
    );
    if (smallModelMonthlyAtFull < afterBatchCost) {
      routingSplitShare = rawRoutingSplit;
      routedSmallModel = cheapestSmall;
      afterRoutingCost =
        afterBatchCost * (1 - routingSplitShare) +
        smallModelMonthlyAtFull * routingSplitShare;
    }
  }
  const routingSavings = Math.max(0, afterBatchCost - afterRoutingCost);

  // STEP 5: Meterline 20% committed capacity added ONLY on remaining post-optimization spend
  const afterMeterlineCost = afterRoutingCost * (1 - METERLINE_COMMITTED_DISCOUNT);
  const committedCapacitySavings = Math.max(0, afterRoutingCost - afterMeterlineCost);

  const selfServeMonthlySavings =
    downgradeSavings + cachingSavings + batchSavings + routingSavings;
  const totalWithMeterlineMonthlySavings =
    selfServeMonthlySavings + committedCapacitySavings;

  const topThreeOptions: ModelOptionComparison[] = rankedQualifying
    .slice(0, 3)
    .map(({ model, postLeverCost }) => ({
      modelId: model.id,
      displayName: model.displayName,
      providerLabel: model.providerLabel,
      qualityTier: model.taskTiers[line.taskType],
      estimatedMonthlyCost: roundUSD(postLeverCost),
      monthlySavingsVsCurrent: roundUSD(
        Math.max(0, currentMonthlyCost - postLeverCost),
      ),
      tradeOff: buildTradeOffNote(model, currentModel, line.taskType),
    }));

  // Concise one-sentence explanation
  let reason: string;
  if (selfServeMonthlySavings < 0.5 && currentMonthlyCost > 0) {
    reason = `${currentModel.displayName} is already the lowest-cost qualifying model for your ${line.qualityRequirement.replaceAll("_", " ")} requirement on this task.`;
  } else if (shouldSwitchModel && routedSmallModel) {
    reason = `Switch to ${targetModel.displayName} (${targetModel.taskTiers[line.taskType]} tier) and route ${Math.round(routingSplitShare * 100)}% of simple turns to ${routedSmallModel.displayName}, capturing caching and batch discounts on remaining traffic.`;
  } else if (shouldSwitchModel) {
    reason = `Move from ${currentModel.displayName} to ${targetModel.displayName} while keeping ${targetModel.taskTiers[line.taskType]}-tier quality${cachingSavings > 0 ? " and caching repeated prefixes" : ""}${batchSavings > 0 ? " plus 50% async batch savings" : ""}.`;
  } else if (routedSmallModel) {
    reason = `Keep ${targetModel.displayName} for hard queries while routing ${Math.round(routingSplitShare * 100)}% of easy turns to ${routedSmallModel.displayName}${cachingSavings > 0 ? " and enabling prefix caching" : ""}${batchSavings > 0 ? " plus batch processing" : ""}.`;
  } else {
    reason = `Stay on ${targetModel.displayName} and unlock ${cachingSavings > 0 ? "prompt caching" : ""}${cachingSavings > 0 && batchSavings > 0 ? " + " : ""}${batchSavings > 0 ? targetModel.batchLabel.toLowerCase() : ""} without changing model quality.`;
  }

  return {
    lineId: line.id,
    lineName: line.name.trim() || "Workload Line",
    currentModel,
    targetModel,
    currentMonthlyCost,
    afterDowngradeCost,
    afterCachingCost,
    afterBatchCost,
    afterRoutingCost,
    afterMeterlineCost,
    downgradeSavings,
    cachingSavings,
    batchSavings,
    routingSavings,
    committedCapacitySavings,
    selfServeMonthlySavings,
    totalWithMeterlineMonthlySavings,
    routingSplitShare,
    routedSmallModel,
    reason,
    cachingNote: cacheEval.reason,
    topThreeOptions,
  };
}

export function analyzeWorkload(lines: WorkloadLineInput[]): CostAnalysisResult {
  const analyzed = lines.map(analyzeWorkloadLine);

  const currentMonthlySpend = analyzed.reduce(
    (sum, l) => sum + l.currentMonthlyCost,
    0,
  );
  const selfServeMonthlySpend = analyzed.reduce(
    (sum, l) => sum + l.afterRoutingCost,
    0,
  );
  const withMeterlineMonthlySpend = analyzed.reduce(
    (sum, l) => sum + l.afterMeterlineCost,
    0,
  );

  const downgrade = analyzed.reduce((sum, l) => sum + l.downgradeSavings, 0);
  const caching = analyzed.reduce((sum, l) => sum + l.cachingSavings, 0);
  const batch = analyzed.reduce((sum, l) => sum + l.batchSavings, 0);
  const routing = analyzed.reduce((sum, l) => sum + l.routingSavings, 0);
  const committedCapacity = analyzed.reduce(
    (sum, l) => sum + l.committedCapacitySavings,
    0,
  );

  const selfServeMonthlySavings = downgrade + caching + batch + routing;
  const totalWithMeterlineMonthlySavings =
    selfServeMonthlySavings + committedCapacity;

  let recommendationTier: CostAnalysisResult["recommendationTier"];
  const selfServeSavingsRatio =
    currentMonthlySpend > 0 ? selfServeMonthlySavings / currentMonthlySpend : 0;

  if (totalWithMeterlineMonthlySavings >= 1000) {
    recommendationTier = "high_savings_meterline";
  } else if (
    totalWithMeterlineMonthlySavings < 50 ||
    (selfServeMonthlySavings < 50 && selfServeSavingsRatio < 0.05)
  ) {
    recommendationTier = "already_efficient";
  } else {
    recommendationTier = "moderate_savings";
  }

  return {
    lines: analyzed,
    totals: {
      currentMonthlySpend: roundUSD(currentMonthlySpend),
      selfServeMonthlySpend: roundUSD(selfServeMonthlySpend),
      withMeterlineMonthlySpend: roundUSD(withMeterlineMonthlySpend),
      selfServeMonthlySavings: roundUSD(selfServeMonthlySavings),
      selfServeAnnualSavings: roundUSD(selfServeMonthlySavings * 12),
      committedCapacityMonthlySavings: roundUSD(committedCapacity),
      totalWithMeterlineMonthlySavings: roundUSD(
        totalWithMeterlineMonthlySavings,
      ),
      totalWithMeterlineAnnualSavings: roundUSD(
        totalWithMeterlineMonthlySavings * 12,
      ),
      leverTotals: {
        downgrade: roundUSD(downgrade),
        caching: roundUSD(caching),
        batch: roundUSD(batch),
        routing: roundUSD(routing),
        committedCapacity: roundUSD(committedCapacity),
      },
    },
    recommendationTier,
    methodologyNotes: [
      "Levers are applied sequentially on remaining spend so discounts never double-count: (1) Model downgrade -> (2) Prompt caching on the target model -> (3) Batch/Off-Peak pricing on deferrable share -> (4) Complexity routing -> (5) Meterline 20% committed capacity on residual spend.",
      "Prompt caching assumes a 90% warm cache-hit rate and 10% cold/TTL-refresh rate (including Anthropic 1.25x cache write fees where applicable) and only triggers when repeated prefix tokens meet the target model's minimum threshold.",
      "Complexity routing offloads 10%-40% of trivial requests (by task type & quality requirement) to the cheapest qualifying model; when 'Cheapest that works' is selected, Step 1 already moves 100% of traffic so routing adds $0.",
      "Meterline committed capacity assumes a flat 20% discount off remaining optimized list spend.",
    ],
  };
}
