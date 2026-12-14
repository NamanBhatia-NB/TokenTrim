import { describe, expect, it } from "vitest";
import { parseAndValidateIntakePayload } from "@/lib/intake-schema";

describe("Plain-English Intake Schema Validation", () => {
  it("parses valid LLM JSON, normalizes legacy GPT-4 alias, and preserves inferred fields", () => {
    const raw = JSON.stringify({
      lines: [
        {
          name: "Support Bot",
          modelId: "gpt-4",
          requestsPerMonth: 40000,
          avgInputTokens: 2500,
          avgOutputTokens: 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.6,
          batchableShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "modelId"],
        },
        {
          name: "Nightly Ticket Tagger",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 200000,
          avgInputTokens: 600,
          avgOutputTokens: 60,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0.3,
          batchableShare: 1.0,
          inferredFields: ["modelId", "avgInputTokens"],
        },
      ],
      assumptionsNote: "Mapped GPT-4-class to GPT-6.2 Sol and assumed nightly job is 100% batchable.",
    });

    const parsed = parseAndValidateIntakePayload(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.lines).toHaveLength(2);
      expect(parsed.lines[0].modelId).toBe("gpt-6.2-sol");
      expect(parsed.lines[0].inferredFields).toContain("modelId");
      expect(parsed.lines[1].batchableShare).toBe(1.0);
    }
  });

  it("strips markdown code fences before parsing LLM JSON", () => {
    const fenced = [
      "```json",
      JSON.stringify({
        lines: [
          {
            name: "RAG Assistant",
            modelId: "claude-sonnet-5-5",
            requestsPerMonth: 15000,
            avgInputTokens: 3200,
            avgOutputTokens: 350,
            taskType: "rag_qa",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.5,
            batchableShare: 0,
            inferredFields: ["avgOutputTokens"],
          },
        ],
        assumptionsNote: "Standard RAG estimates.",
      }),
      "```",
    ].join("\n");

    const parsed = parseAndValidateIntakePayload(fenced);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.lines[0].modelId).toBe("claude-sonnet-5-5");
    }
  });

  it("rejects malformed or truncated JSON so caller falls back to manual form", () => {
    const broken = '{"lines": [{"name": "Bot", "modelId": "gpt-6.2-sol"';
    const parsed = parseAndValidateIntakePayload(broken);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error).toContain("valid JSON");
    }
  });

  it("rejects unknown modelId or out-of-range numbers against strict Zod schema", () => {
    const invalidFields = JSON.stringify({
      lines: [
        {
          name: "Unknown Stack",
          modelId: "nonexistent-model-9000",
          requestsPerMonth: -50,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 1.5,
          batchableShare: 0,
          inferredFields: [],
        },
      ],
      assumptionsNote: "",
    });

    const parsed = parseAndValidateIntakePayload(invalidFields);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error).toContain("schema validation");
    }
  });
});
