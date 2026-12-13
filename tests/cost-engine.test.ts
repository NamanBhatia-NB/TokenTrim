import { describe, expect, it } from "vitest";
import {
  METERLINE_COMMITTED_DISCOUNT,
  analyzeWorkload,
  analyzeWorkloadLine,
} from "@/lib/cost-engine";
import { MODEL_CATALOG } from "@/lib/models";
import type { WorkloadLineInput } from "@/lib/types";

describe("Deterministic LLM Cost Engine", () => {
  it("calculates exact baseline monthly spend from published per-1M token prices", () => {
    const line: WorkloadLineInput = {
      id: "t1",
      name: "Support Bot",
      modelId: "gpt-6.3-astra", // $8.00/1M in, $40.00/1M out
      requestsPerMonth: 40_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    };

    const result = analyzeWorkloadLine(line);
    // Input: 40,000 * 2,000 = 80M tokens -> 80 * $8 = $640
    // Output: 40,000 * 500 = 20M tokens -> 20 * $40 = $800
    expect(result.currentMonthlyCost).toBeCloseTo(1440, 2);
  });

  it("covers all 6 required providers with flagship, mid, and smallest models", () => {
    const providers = new Set(MODEL_CATALOG.map((m) => m.provider));
    expect(providers).toEqual(
      new Set(["openai", "anthropic", "google", "mistral", "deepseek", "together"]),
    );
    for (const provider of providers) {
      const scales = new Set(
        MODEL_CATALOG.filter((m) => m.provider === provider).map((m) => m.scale),
      );
      expect(scales.has("flagship")).toBe(true);
      expect(scales.has("mid")).toBe(true);
      expect(scales.has("smallest")).toBe(true);
    }
  });

  it("respects quality requirement and excludes unsuitable tiny models from code generation", () => {
    const frontierLine: WorkloadLineInput = {
      id: "t2a",
      name: "Repo Agent",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 10_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 800,
      taskType: "code_generation",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    };

    const frontierRes = analyzeWorkloadLine(frontierLine);
    expect(frontierRes.targetModel.taskTiers.code_generation).toBe("frontier");

    const cheapCodeLine: WorkloadLineInput = {
      ...frontierLine,
      id: "t2b",
      qualityRequirement: "cheapest_that_works",
    };
    const cheapRes = analyzeWorkloadLine(cheapCodeLine);
    expect(cheapRes.targetModel.taskTiers.code_generation).not.toBe("unsuitable");
    expect(["together-llama-3.2-3b", "ministral-3-3b"]).not.toContain(
      cheapRes.targetModel.id,
    );
  });

  it("enforces provider minimum prefix threshold and skips unsupported caching", () => {
    // For code_generation, 3B models are unsuitable so GPT-6 Luna (min 1,024 prefix) is selected
    const belowMinPrefix = analyzeWorkloadLine({
      id: "t3a",
      name: "Short Prefix Code Helper",
      modelId: "gpt-6-luna",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 200,
      taskType: "code_generation",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5, // 750 tokens < 1,024 threshold
      batchableShare: 0,
    });
    expect(belowMinPrefix.cachingSavings).toBe(0);

    // Same workload above 1,024 prefix tokens unlocks prompt caching savings
    const aboveMinPrefix = analyzeWorkloadLine({
      id: "t3b",
      name: "Long System Prompt Code Helper",
      modelId: "gpt-6-luna",
      requestsPerMonth: 100_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 200,
      taskType: "code_generation",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5, // 1,500 tokens >= 1,024 threshold
      batchableShare: 0,
    });
    expect(aboveMinPrefix.cachingSavings).toBeGreaterThan(0);

    // Llama 3.2 3B on Together AI has no prefix caching pricing -> $0 caching savings
    const noCacheTogether = analyzeWorkloadLine({
      id: "t3c",
      name: "Open-Weight Tagging",
      modelId: "together-llama-3.2-3b",
      requestsPerMonth: 100_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.8,
      batchableShare: 0,
    });
    expect(noCacheTogether.cachingSavings).toBe(0);
  });

  it("never double-counts levers: sequential waterfall equals exact total savings", () => {
    const line: WorkloadLineInput = {
      id: "t4",
      name: "Nightly Ticket Pipeline",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 400,
      taskType: "classification_extraction",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.7,
      batchableShare: 0.8,
    };

    const res = analyzeWorkloadLine(line);

    // Must downgrade first; caching & batch are computed ONLY on post-downgrade spend
    expect(res.targetModel.id).not.toBe("gpt-6.3-astra");
    expect(res.afterDowngradeCost).toBeLessThan(res.currentMonthlyCost);
    expect(res.afterCachingCost).toBeLessThanOrEqual(res.afterDowngradeCost);
    expect(res.afterBatchCost).toBeLessThanOrEqual(res.afterCachingCost);
    expect(res.afterRoutingCost).toBeLessThanOrEqual(res.afterBatchCost);

    // Caching savings must never exceed post-downgrade cost!
    expect(res.cachingSavings).toBeLessThanOrEqual(res.afterDowngradeCost);
    // Batch savings must never exceed post-caching cost!
    expect(res.batchSavings).toBeLessThanOrEqual(res.afterCachingCost);

    // Exact waterfall identity (telescoping sum with zero overlap)
    const sumOfLevers =
      res.downgradeSavings +
      res.cachingSavings +
      res.batchSavings +
      res.routingSavings;
    expect(sumOfLevers).toBeCloseTo(
      res.currentMonthlyCost - res.afterRoutingCost,
      6,
    );

    // Total savings can never reach >= 100% of current spend
    expect(res.totalWithMeterlineMonthlySavings).toBeLessThan(
      res.currentMonthlyCost,
    );
  });

  it("applies zero routing savings when cheapest_that_works already selects smallest tier", () => {
    const res = analyzeWorkloadLine({
      id: "t5",
      name: "Simple Classifier",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 100_000,
      avgInputTokens: 600,
      avgOutputTokens: 50,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.3,
      batchableShare: 0.5,
    });

    expect(res.routingSplitShare).toBe(0);
    expect(res.routingSavings).toBe(0);
  });

  it("does not recommend off-peak-only DeepSeek SKUs to 24/7 synchronous workloads", () => {
    const syncChat = analyzeWorkloadLine({
      id: "t6",
      name: "Live Support Chat",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 50_000,
      avgInputTokens: 1500,
      avgOutputTokens: 300,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.4,
      batchableShare: 0,
    });

    expect(syncChat.targetModel.requiresOffPeakWindow).not.toBe(true);
  });

  it("applies Meterline 20% discount only on residual spend and classifies high vs lean tiers honestly", () => {
    const highSpend = analyzeWorkload([
      {
        id: "high",
        name: "Enterprise Chat",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 120_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 600,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.6,
        batchableShare: 0.1,
      },
    ]);

    expect(highSpend.recommendationTier).toBe("high_savings_meterline");
    expect(highSpend.totals.committedCapacityMonthlySavings).toBeCloseTo(
      highSpend.totals.selfServeMonthlySpend * METERLINE_COMMITTED_DISCOUNT,
      1,
    );

    const leanStack = analyzeWorkload([
      {
        id: "lean",
        name: "Tiny Classifier",
        modelId: "together-llama-3.2-3b",
        requestsPerMonth: 50_000,
        avgInputTokens: 400,
        avgOutputTokens: 50,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
    ]);

    expect(leanStack.recommendationTier).toBe("already_efficient");
    expect(leanStack.totals.leverTotals.downgrade).toBe(0);
    expect(leanStack.totals.leverTotals.caching).toBe(0);
    expect(leanStack.totals.leverTotals.batch).toBe(0);
  });
});
