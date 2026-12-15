<script setup lang="ts">
import type { AssistantResult } from "~~/server/utils/assistant";

const props = defineProps<{ result: AssistantResult; approved: boolean }>();
const emit = defineEmits<{ approve: [reply: string]; regenerate: [] }>();

const draft = ref(props.result.analysis.reply);
watch(
  () => props.result,
  (r) => (draft.value = r.analysis.reply),
);
const edited = computed(() => draft.value !== props.result.analysis.reply);
const a = computed(() => props.result.analysis);

const urgencyClass = computed(() =>
  a.value.urgency === "urgent" ? "bg-brick-soft text-brick" : a.value.urgency === "normal" ? "bg-line/60 text-ink" : "bg-line/40 text-muted",
);

async function approve() {
  await navigator.clipboard?.writeText(draft.value).catch(() => {});
  emit("approve", draft.value);
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center gap-1.5 font-mono text-[11px] uppercase tracking-wide">
      <span class="rounded bg-ink px-1.5 py-0.5 text-white">{{ a.language }}</span>
      <span v-for="i in a.intents" :key="i" class="rounded bg-line/60 px-1.5 py-0.5">{{ i.replaceAll("_", " ") }}</span>
      <span class="rounded px-1.5 py-0.5" :class="urgencyClass">{{ a.urgency }}</span>
    </div>

    <div v-if="a.needs_human" class="rounded-md border border-amber/40 bg-amber-soft px-3 py-2 text-sm text-amber">
      <strong class="font-semibold">Needs the host.</strong> {{ a.human_reason }}
    </div>
    <div
      v-for="(g, i) in result.guard"
      :key="i"
      class="rounded-md border px-3 py-2 text-sm"
      :class="g.kind === 'injection' ? 'border-brick/40 bg-brick-soft text-brick' : 'border-amber/40 bg-amber-soft text-amber'"
    >
      <strong class="font-semibold">Guardrail:</strong> {{ g.message }}
    </div>

    <section>
      <h4 class="mb-2 text-xs font-medium uppercase tracking-wider text-muted">What the guest asks</h4>
      <ul class="divide-y divide-line rounded-md border border-line bg-panel">
        <li v-for="(q, i) in a.questions" :key="i" class="flex items-start justify-between gap-3 px-3 py-2 text-[13.5px]">
          <span>{{ q.question }}</span>
          <span class="flex shrink-0 gap-1 font-mono text-[11px]">
            <span v-for="id in q.rule_ids" :key="id" class="rounded bg-pine-soft px-1.5 py-0.5 text-pine">{{ id }}</span>
            <span v-if="!q.answered_by_rules" class="rounded bg-amber-soft px-1.5 py-0.5 text-amber">not in rules</span>
          </span>
        </li>
      </ul>
    </section>

    <section>
      <div class="mb-2 flex items-baseline justify-between">
        <h4 class="text-xs font-medium uppercase tracking-wider text-muted">Reply draft</h4>
        <span v-if="edited" class="font-mono text-[11px] text-muted">edited by you</span>
      </div>
      <textarea
        v-model="draft"
        rows="7"
        aria-label="Reply draft"
        class="w-full resize-y rounded-md border border-line bg-white px-3 py-2.5 text-[15px] leading-relaxed outline-none focus:border-pine"
      />
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <button
          class="rounded-md bg-pine px-4 py-2 text-sm font-medium text-white transition hover:bg-ink disabled:opacity-50"
          :disabled="approved"
          @click="approve"
        >
          {{ approved ? "Approved · copied" : "Approve and copy" }}
        </button>
        <button class="rounded-md border border-line px-4 py-2 text-sm transition hover:border-ink" @click="emit('regenerate')">
          Regenerate
        </button>
        <span class="ml-auto font-mono text-[11px] text-muted tabular-nums">
          {{ (result.usage.latencyMs / 1000).toFixed(1) }} s ·
          {{ (result.usage.inputTokens + result.usage.cacheReadTokens + result.usage.cacheWriteTokens).toLocaleString("en-US") }} in /
          {{ result.usage.outputTokens.toLocaleString("en-US") }} out · ${{ result.usage.costUsd.toFixed(4) }}
        </span>
      </div>
      <p class="mt-2 text-xs text-muted">Nothing is sent to the guest automatically. Approving copies the reply so you can paste it.</p>
    </section>
  </div>
</template>
