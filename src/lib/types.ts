export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type ModelScale = "flagship" | "mid" | "smallest";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

/** Quality tier of a model for a given task type. `unsuitable` excludes fragile tiny models from demanding tasks like multi-step tool agents. */
export type TaskQualityTier = "frontier" | "strong" | "efficient" | "unsuitable";

export interface ModelPricing {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  displayName: string;
  apiModelId: string;
  scale: ModelScale;
  contextWindow: number;
  /** Standard uncached input USD per 1M tokens */
  inputPer1M: number;
  /** Standard output USD per 1M tokens */
  outputPer1M: number;
  /** Cached input read USD per 1M tokens, or null if unsupported on this SKU */
  cachedInputPer1M: number | null;
  /** Cache write USD per 1M tokens (defaults to inputPer1M when null, or 1.25x for Anthropic 5m TTL) */
  cacheWritePer1M: number | null;
  /** Minimum prompt prefix length in tokens before prompt caching triggers */
  minCachePrefixTokens: number;
  /** Fraction discount for asynchronous batch / off-peak processing (e.g., 0.5 for 50% off) */
  batchDiscount: number;
  /** Human label explaining the async lever (Batch API vs Off-Peak window) */
  batchLabel: string;
  /** Whether caching and batch discounts stack multiplicatively on this provider */
  batchStacksWithCache: boolean;
  /** Official pricing page URL verified 2026-12-17 */
  pricingUrl: string;
  /** True if this SKU represents an off-peak-only schedule rather than 24/7 synchronous availability */
  requiresOffPeakWindow?: boolean;
  /** Short technical note shown in model comparisons */
  pricingNote?: string;
  /** Quality tier per task type backed by MODEL_TIERS.md */
  taskTiers: Record<TaskType, TaskQualityTier>;
  /** Short benchmark-grounded summary for trade-off notes */
  benchmarkNote: string;
}

export interface WorkloadLineInput {
  id: string;
  name: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that form a repeated prefix (0 to 1) */
  repeatedPrefixShare: number;
  /** Share of requests that can wait up to 24 hours (0 to 1) */
  batchableShare: number;
  /** Field names inferred by AI intake, shown as badges before calculation */
  inferredFields?: string[];
}

export interface ModelOptionComparison {
  modelId: string;
  displayName: string;
  providerLabel: string;
  qualityTier: TaskQualityTier;
  estimatedMonthlyCost: number;
  monthlySavingsVsCurrent: number;
  tradeOff: string;
}

export interface LineCostBreakdown {
  lineId: string;
  lineName: string;
  currentModel: ModelPricing;
  targetModel: ModelPricing;
  currentMonthlyCost: number;
  /** Cost sequentially after each non-overlapping lever */
  afterDowngradeCost: number;
  afterCachingCost: number;
  afterBatchCost: number;
  afterRoutingCost: number;
  /** Cost after Meterline's flat 20% committed capacity discount on remaining spend */
  afterMeterlineCost: number;
  /** Per-lever monthly savings (sum === currentMonthlyCost - afterRoutingCost) */
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  /** Additional savings from Meterline 20% committed capacity */
  committedCapacitySavings: number;
  selfServeMonthlySavings: number;
  totalWithMeterlineMonthlySavings: number;
  /** Assumed easy-request split routed to small model (0 if already smallest or N/A) */
  routingSplitShare: number;
  routedSmallModel: ModelPricing | null;
  reason: string;
  cachingNote: string;
  topThreeOptions: ModelOptionComparison[];
}

export interface CostAnalysisResult {
  lines: LineCostBreakdown[];
  totals: {
    currentMonthlySpend: number;
    /** Optimized monthly spend using self-serve levers (downgrade + caching + batch + routing) */
    selfServeMonthlySpend: number;
    /** Optimized monthly spend including Meterline 20% committed capacity */
    withMeterlineMonthlySpend: number;
    selfServeMonthlySavings: number;
    selfServeAnnualSavings: number;
    committedCapacityMonthlySavings: number;
    totalWithMeterlineMonthlySavings: number;
    totalWithMeterlineAnnualSavings: number;
    /** Total contribution of each lever across all lines */
    leverTotals: {
      downgrade: number;
      caching: number;
      batch: number;
      routing: number;
      committedCapacity: number;
    };
  };
  /** Threshold tier driving honest UI recommendations */
  recommendationTier: "high_savings_meterline" | "moderate_savings" | "already_efficient";
  methodologyNotes: string[];
}

export interface PublicReportPayload {
  id: string;
  createdAt: string;
  workload: WorkloadLineInput[];
  analysis: CostAnalysisResult;
}
