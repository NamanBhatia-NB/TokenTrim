import { afterEach, describe, expect, it } from "vitest";
import {
  HARD_DAILY_LLM_CAP_USD,
  estimateIntakeCallCostUsd,
  getConfiguredDailyCapUsd,
  reserveDailyLlmBudget,
} from "@/lib/guardrails";
import {
  LeadCaptureSchema,
  MAX_INTAKE_DESCRIPTION_CHARS,
  PlainEnglishRequestSchema,
} from "@/lib/intake-schema";

describe("Abuse Protection & Hard $5/Day Spend Cap", () => {
  const prevCap = process.env.LLM_DAILY_CAP_USD;

  afterEach(() => {
    if (prevCap === undefined) delete process.env.LLM_DAILY_CAP_USD;
    else process.env.LLM_DAILY_CAP_USD = prevCap;
  });

  it("clamps daily LLM budget cap at $5.00 even if env var is set higher", () => {
    process.env.LLM_DAILY_CAP_USD = "50.00";
    expect(getConfiguredDailyCapUsd()).toBe(HARD_DAILY_LLM_CAP_USD);
    process.env.LLM_DAILY_CAP_USD = "2.50";
    expect(getConfiguredDailyCapUsd()).toBe(2.5);
  });

  it("blocks intake once the daily $5.00 budget ceiling is reached", async () => {
    delete process.env.DATABASE_URL;
    process.env.LLM_DAILY_CAP_USD = "5.00";

    // Reserve $5.00 in one chunk -> allowed
    const first = await reserveDailyLlmBudget(5.0);
    expect(first.allowed).toBe(true);

    // Next tiny $0.005 call -> blocked!
    const second = await reserveDailyLlmBudget(0.005);
    expect(second.allowed).toBe(false);
    expect(estimateIntakeCallCostUsd(1000, 500)).toBeGreaterThan(0);
  });

  it("enforces max input length on intake and validates lead capture payloads", () => {
    const tooLong = "x".repeat(MAX_INTAKE_DESCRIPTION_CHARS + 1);
    const badIntake = PlainEnglishRequestSchema.safeParse({
      description: tooLong,
    });
    expect(badIntake.success).toBe(false);

    const goodLead = LeadCaptureSchema.safeParse({
      reportId: "abc123def4",
      email: "founder@acme.ai",
      companyName: "Acme AI",
      role: "CTO",
      monthlySpendBand: "2500_10000",
      leadType: "meterline_call",
      website: "",
    });
    expect(goodLead.success).toBe(true);
  });
});
