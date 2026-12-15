<script setup lang="ts">
import type { GuestMessage } from "~~/shared/data";

defineProps<{
  messages: GuestMessage[];
  selectedId: string | null;
  status: Record<string, "draft" | "approved" | "human" | undefined>;
  propertyName: (id: string) => string;
}>();
defineEmits<{ select: [id: string] }>();
</script>

<template>
  <ul class="divide-y divide-line">
    <li v-for="m in messages" :key="m.id">
      <button
        class="w-full px-4 py-3 text-left transition hover:bg-white"
        :class="selectedId === m.id ? 'bg-white shadow-[inset_3px_0_0_var(--pine)]' : ''"
        @click="$emit('select', m.id)"
      >
        <div class="flex items-baseline justify-between gap-2">
          <span class="font-medium">{{ m.guest }}</span>
          <span class="font-mono text-[11px] text-muted">{{ m.receivedAt.slice(11) }}</span>
        </div>
        <div class="mt-0.5 text-xs text-muted">{{ propertyName(m.propertyId) }} · {{ m.channel }}</div>
        <p class="mt-1.5 line-clamp-2 text-[13.5px] leading-snug text-ink/80">{{ m.text }}</p>
        <span
          v-if="status[m.id]"
          class="mt-2 inline-block rounded px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-wide"
          :class="{
            'bg-pine-soft text-pine': status[m.id] === 'approved',
            'bg-amber-soft text-amber': status[m.id] === 'human',
            'bg-line/60 text-muted': status[m.id] === 'draft',
          }"
        >
          {{ status[m.id] === "approved" ? "approved" : status[m.id] === "human" ? "needs host" : "draft ready" }}
        </span>
      </button>
    </li>
  </ul>
</template>
