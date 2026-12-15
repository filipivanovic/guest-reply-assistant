# Guest Reply Assistant

**Live demo: https://guest-reply-assistant.vercel.app** (runs on a small daily budget; if it is used up, run it locally)

An inbox for short-term rental hosts. AI reads each guest message, works out what the guest wants, and drafts a reply in the guest's language. The draft is based only on that apartment's house rules, and it cites which rules it used. The host edits and approves every reply. Nothing is sent automatically.

Built as a portfolio project: an AI feature added to a Vue 3 / Nuxt app the way a real product needs it. That means structured output, grounding in a source, guardrails in code, a human in the loop, and evals.

## What it shows

| | |
|---|---|
| **Structured output** | One call returns validated JSON (Zod schema): language, intents, urgency, whether the host must step in and why, each question with the rule IDs that answer it, and the reply draft. |
| **Grounded answers** | The model may use only the property's house rules. Cited rules are highlighted next to the draft. If the rules don't cover a question, the draft says the host will check, and the message is flagged. |
| **Guardrails in code, not just in the prompt** | After the model answers, code removes citations to rules that don't exist. It also escalates any draft that promises a refund, a discount or "confirmed" wording. |
| **Prompt injection handling** | Guest text is passed as tagged data. Messages that try to give the assistant instructions are flagged, and the demo inbox includes two attempts. |
| **Human in the loop** | The host can edit the draft, approve it (which copies it to the clipboard) or regenerate it. Messages are marked as draft ready, needs host, or approved. |
| **Cost visibility** | Each analysis shows latency, tokens and cost. Prompt caching covers the instructions and house rules. Effort is set to `low`, since this is a short, routine task. |
| **Tests and evals** | Unit tests for the guardrails and the API call (fake client, no cost). 15 labelled messages in 5 languages check language, escalation, urgency, injection detection, citations, and that no draft promises money. |

## How it works

```
Vue 3 / Nuxt UI (app/)
  │  POST /api/analyze  { propertyId, text }
  ▼
Nitro route (server/api/analyze.post.ts): validation, rate limit
  ▼
analyzeMessage (server/utils/assistant.ts)
  ├─ system: instructions + house rules (cached)
  ├─ user: <guest_message>…</guest_message>
  ├─ Claude Opus 5.5, structured output (Zod), effort low, fallback model on refusal
  └─ applyGuards: drop unknown rule IDs, escalate money promises, report injection
  ▼
Analysis + guard notes + usage → inbox, draft editor, highlighted rules
```

## Run it

```bash
npm install
ant auth login        # or put ANTHROPIC_API_KEY in .env (see .env.example)
npm run dev
```

```bash
npm test              # guardrail and API-call tests, no API cost
npm run eval          # 15 labelled messages against the real model; a few dimes in total
```

## Results

Last eval run (15 Dec 2026, Claude Opus 5.5): **15/15 passed**, $0.12 for all 15 messages (under 1 cent each), 2.5–5 s per message.

The first run scored 12/15. All three failures came from wrong labels, not wrong answers:
- Two late or early check-ins needed the host to confirm, which the rules require.
- One message opened with "Ciao!" but was written in English.

The run also showed that the model didn't know the stay dates. A weekend check-in request can only be answered with the dates, so guest name and stay are now sent with each message.

## Data

The two apartments, their house rules and all guest messages are made up for the demo.

## Stack

Nuxt 4, Vue 3 (Composition API, `<script setup>`), TypeScript, Tailwind CSS 4, Anthropic TypeScript SDK, Zod, Vitest.
