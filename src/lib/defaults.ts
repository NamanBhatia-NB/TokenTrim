import type { WorkloadLineInput } from "./types";

export const DEFAULT_MANUAL_LINES: WorkloadLineInput[] = [
  {
    id: "line-support-bot",
    name: "Customer Support Bot",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2800,
    avgOutputTokens: 450,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchableShare: 0,
  },
  {
    id: "line-ticket-tagger",
    name: "Nightly Ticket Tagger",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 200_000,
    avgInputTokens: 650,
    avgOutputTokens: 80,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.35,
    batchableShare: 1.0,
  },
];

export const PRESET_DESCRIPTIONS = [
  {
    label: "Support bot + nightly ticket tagger",
    text: "We run a support bot on GPT-4-class models, about 40k chats a month with a long system prompt, and a nightly job that tags 200k tickets.",
  },
  {
    label: "Coding copilot + RAG search",
    text: "Our dev assistant uses Claude Opus 5.5 for 25k code generation turns/month (3k input, 700 output) and we run 150k RAG Q&A lookups on Gemini 4 Carbon with shared docs.",
  },
  {
    label: "Already-lean stack",
    text: "We already run 80k short classification calls per month on Llama 3.2 3B with no system prompt and real-time latency.",
  },
];
