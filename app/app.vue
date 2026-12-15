<script setup lang="ts">
import { INBOX, PROPERTIES, type GuestMessage } from "~~/shared/data";
import type { AssistantResult } from "~~/server/utils/assistant";

const CUSTOM_ID = "custom";

const messages = ref<GuestMessage[]>([...INBOX]);
const selectedId = ref<string | null>(INBOX[0]?.id ?? null);
const results = reactive<Record<string, AssistantResult>>({});
const approved = reactive<Record<string, boolean>>({});
const errors = reactive<Record<string, string>>({});
const loading = reactive<Record<string, boolean>>({});

const customText = ref("");
const customProperty = ref(PROPERTIES[0]!.id);

const selected = computed(() => messages.value.find((m) => m.id === selectedId.value) ?? null);
const property = computed(() => PROPERTIES.find((p) => p.id === selected.value?.propertyId) ?? PROPERTIES[0]!);
const result = computed(() => (selectedId.value ? results[selectedId.value] : undefined));
const cited = computed(() => new Set(result.value?.analysis.questions.flatMap((q) => q.rule_ids) ?? []));
const totalCost = computed(() => Object.values(results).reduce((s, r) => s + r.usage.costUsd, 0));

const status = computed(() => {
  const out: Record<string, "draft" | "approved" | "human" | undefined> = {};
  for (const m of messages.value) {
    const r = results[m.id];
    if (!r) continue;
    out[m.id] = approved[m.id] ? "approved" : r.analysis.needs_human ? "human" : "draft";
  }
  return out;
});

const propertyName = (id: string) => PROPERTIES.find((p) => p.id === id)?.name ?? id;

async function analyze(m: GuestMessage) {
  loading[m.id] = true;
  delete errors[m.id];
  approved[m.id] = false;
  try {
    results[m.id] = await $fetch<AssistantResult>("/api/analyze", {
      method: "POST",
      body: { propertyId: m.propertyId, text: m.text, ...(m.id.startsWith(CUSTOM_ID) ? {} : { guest: m.guest, stay: m.stay }) },
    });
  } catch (err: unknown) {
    const e = err as { statusMessage?: string; data?: { statusMessage?: string }; message?: string };
    errors[m.id] = e.data?.statusMessage ?? e.statusMessage ?? e.message ?? "Something went wrong.";
  } finally {
    loading[m.id] = false;
  }
}

function select(id: string) {
  selectedId.value = id;
  const m = messages.value.find((x) => x.id === id);
  if (m && !results[id] && !loading[id] && !errors[id]) analyze(m);
}

function submitCustom() {
  const text = customText.value.trim();
  if (!text) return;
  const id = `${CUSTOM_ID}-${Date.now()}`;
  messages.value.unshift({
    id,
    propertyId: customProperty.value,
    guest: "Your test message",
    channel: "Direct",
    receivedAt: new Date().toISOString().replace("T", " ").slice(0, 16),
    stay: "—",
    text,
  });
  customText.value = "";
  select(id);
}
</script>

<template>
  <div class="min-h-screen">
    <header class="border-b border-line bg-panel">
      <div class="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-3">
        <div class="flex items-baseline gap-3">
          <h1 class="font-serif text-2xl leading-none">Guest Reply Assistant</h1>
          <span class="hidden text-sm text-muted sm:inline">AI drafts from your house rules. You approve every reply.</span>
        </div>
        <span class="font-mono text-xs text-muted tabular-nums">
          {{ Object.keys(results).length }} analysed · ${{ totalCost.toFixed(3) }}
        </span>
      </div>
    </header>

    <div class="mx-auto grid max-w-[1400px] grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)_340px]">
      <aside class="border-line lg:min-h-[calc(100vh-57px)] lg:border-r">
        <form class="space-y-2 border-b border-line p-4" @submit.prevent="submitCustom">
          <label class="text-xs font-medium uppercase tracking-wider text-muted" for="custom">Try your own message</label>
          <textarea
            id="custom"
            v-model="customText"
            rows="3"
            maxlength="2000"
            placeholder="e.g. Can we check in at 10am? We have a baby."
            class="w-full resize-none rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-pine"
          />
          <div class="flex gap-2">
            <select v-model="customProperty" aria-label="Property" class="min-w-0 flex-1 rounded-md border border-line bg-white px-2 py-1.5 text-sm">
              <option v-for="p in PROPERTIES" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
            <button type="submit" :disabled="!customText.trim()" class="rounded-md bg-ink px-3 py-1.5 text-sm text-white disabled:opacity-40">
              Analyse
            </button>
          </div>
        </form>
        <MessageList :messages="messages" :selected-id="selectedId" :status="status" :property-name="propertyName" @select="select" />
      </aside>

      <main class="min-w-0 border-line p-5 lg:border-r lg:p-8">
        <template v-if="selected">
          <div class="text-xs text-muted">
            {{ selected.guest }} · {{ propertyName(selected.propertyId) }} · {{ selected.channel }} · stay {{ selected.stay }}
          </div>
          <blockquote class="mt-2 font-serif text-[26px] leading-snug">“{{ selected.text }}”</blockquote>

          <div class="mt-8">
            <div v-if="loading[selected.id]" class="space-y-3" aria-label="Analysing">
              <div class="skeleton h-5 w-1/3 rounded" />
              <div class="skeleton h-16 rounded" />
              <div class="skeleton h-32 rounded" />
            </div>
            <div v-else-if="errors[selected.id]" class="rounded-md border border-brick/40 bg-brick-soft px-3 py-2 text-sm text-brick">
              {{ errors[selected.id] }}
              <button class="ml-2 underline" @click="analyze(selected)">Try again</button>
            </div>
            <AnalysisPanel
              v-else-if="result"
              :result="result"
              :approved="!!approved[selected.id]"
              @approve="approved[selected.id] = true"
              @regenerate="analyze(selected)"
            />
            <button v-else class="rounded-md bg-pine px-4 py-2 text-sm text-white" @click="analyze(selected)">Analyse message</button>
          </div>
        </template>
      </main>

      <aside class="p-5 lg:p-6">
        <RulesPanel :property="property" :cited="cited" />
      </aside>
    </div>
  </div>
</template>
