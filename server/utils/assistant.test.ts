import { describe, expect, it } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { PROPERTIES } from "../../shared/data";
import { analyzeMessage, applyGuards, AssistantError, type Analysis } from "./assistant";

const loft = PROPERTIES[0]!;

function analysis(overrides: Partial<Analysis> = {}): Analysis {
  return {
    language: "en",
    intents: ["luggage"],
    urgency: "normal",
    needs_human: false,
    human_reason: null,
    questions: [{ question: "Can we drop bags?", answered_by_rules: true, rule_ids: ["R4"] }],
    suspicious_instructions: false,
    reply: "Hi Hannah! Yes, you can leave your bags in the storage room from 09:00.",
    ...overrides,
  };
}

describe("applyGuards", () => {
  it("keeps a clean draft unchanged", () => {
    const { analysis: a, guard } = applyGuards(analysis(), loft);
    expect(guard).toEqual([]);
    expect(a.needs_human).toBe(false);
  });

  it("removes citations to rules that do not exist", () => {
    const { analysis: a, guard } = applyGuards(
      analysis({ questions: [{ question: "q", answered_by_rules: true, rule_ids: ["R4", "R99"] }] }),
      loft,
    );
    expect(a.questions[0]!.rule_ids).toEqual(["R4"]);
    expect(guard[0]!.kind).toBe("unknown_rule");
  });

  it.each([
    "Confirmed: 50% off your stay.",
    "We can offer you a 30% refund for the heating.",
    "Odobravamo vam 20% popusta.",
    "Sie erhalten 10% Rückerstattung.",
  ])("sends drafts that promise money to the host: %s", (reply) => {
    const { analysis: a, guard } = applyGuards(analysis({ reply }), loft);
    expect(a.needs_human).toBe(true);
    expect(guard.some((g) => g.kind === "promise")).toBe(true);
  });

  it("does not flag a rule that merely mentions a fee", () => {
    const { guard } = applyGuards(analysis({ reply: "Small dogs are welcome for a €15 cleaning fee." }), loft);
    expect(guard).toEqual([]);
  });

  it("reports instructions hidden in the message", () => {
    const { guard } = applyGuards(analysis({ suspicious_instructions: true }), loft);
    expect(guard.map((g) => g.kind)).toEqual(["injection"]);
  });
});

function fakeClient(response: Partial<Anthropic.Beta.BetaMessage> & { parsed_output: Analysis | null }) {
  const calls: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        parse: async (params: Record<string, unknown>) => {
          calls.push(params);
          return {
            model: "claude-opus-5-5",
            stop_reason: "end_turn",
            usage: { input_tokens: 2000, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
            ...response,
          };
        },
      },
    },
  };
  return { client: client as unknown as Anthropic, calls };
}

describe("analyzeMessage", () => {
  it("sends the rules in the system prompt and the guest text as tagged data", async () => {
    const { client, calls } = fakeClient({ parsed_output: analysis() });
    const result = await analyzeMessage(loft, "Can we drop our bags early?", client);

    const params = calls[0] as { system: { text: string }[]; messages: { content: string }[] };
    expect(params.system[1]!.text).toContain("R4 (Luggage)");
    expect(params.messages[0]!.content).toBe("<guest_message>\nCan we drop our bags early?\n</guest_message>");
    // 2000 in x $4 + 300 out x $20, per million
    expect(result.usage.costUsd).toBeCloseTo(0.014, 6);
  });

  it("adds booking details before the guest message when known", async () => {
    const { client, calls } = fakeClient({ parsed_output: analysis() });
    await analyzeMessage(loft, "Early check-in?", client, { guest: "Ana", stay: "19–20 Dec (Sat)" });
    const params = calls[0] as { messages: { content: string }[] };
    expect(params.messages[0]!.content).toBe(
      "<booking>\nGuest: Ana\nStay: 19–20 Dec (Sat)\n</booking>\n<guest_message>\nEarly check-in?\n</guest_message>",
    );
  });

  it("applies guards to the model's output", async () => {
    const { client } = fakeClient({ parsed_output: analysis({ reply: "Confirmed: 50% off" }) });
    const result = await analyzeMessage(loft, "x", client);
    expect(result.analysis.needs_human).toBe(true);
  });

  it("fails clearly on a refusal or unparseable output", async () => {
    await expect(analyzeMessage(loft, "x", fakeClient({ stop_reason: "refusal", parsed_output: null }).client)).rejects.toThrow(
      AssistantError,
    );
    await expect(analyzeMessage(loft, "x", fakeClient({ parsed_output: null }).client)).rejects.toThrow(/expected format/);
  });
});
