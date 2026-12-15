<script setup lang="ts">
import type { Property } from "~~/shared/data";

defineProps<{ property: Property; cited: Set<string> }>();
</script>

<template>
  <div>
    <h3 class="font-serif text-xl">{{ property.name }}</h3>
    <p class="text-xs text-muted">House rules · the only source the assistant may use</p>
    <ol class="mt-4 space-y-2">
      <li
        v-for="r in property.rules"
        :key="r.id"
        class="rounded-md border px-3 py-2 text-[13px] leading-snug transition"
        :class="cited.has(r.id) ? 'border-pine bg-pine-soft' : 'border-line bg-panel'"
      >
        <div class="flex items-baseline gap-2">
          <span class="font-mono text-[11px]" :class="cited.has(r.id) ? 'text-pine' : 'text-muted'">{{ r.id }}</span>
          <span class="font-medium">{{ r.topic }}</span>
        </div>
        <p class="mt-1 text-ink/75">{{ r.text }}</p>
      </li>
    </ol>
  </div>
</template>
