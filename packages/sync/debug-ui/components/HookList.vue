<script setup lang="ts">
import { computed } from 'vue';

import type { HookCall } from '#/debug/types';

const props = withDefaults(
  defineProps<{
    hooks: HookCall[];
    /**
     * `trace` lists hooks with their per-token return values, `step` gives the
     * plain list of hooks a step executes.
     */
    mode?: 'trace' | 'step';
  }>(),
  { mode: 'trace' }
);

const sorted = computed(() =>
  props.hooks.toSorted((a, b) => Number(b.origin === 'user') - Number(a.origin === 'user'))
);

function returnText(hook: HookCall): string {
  if (hook.returns === undefined) {
    return '';
  }

  const json = JSON.stringify(hook.returns);

  return json.length > 220 ? `${json.slice(0, 217)}…` : json;
}
</script>

<template>
  <ul class="hooks">
    <li v-for="hook in sorted" :key="hook.hook" class="hook">
      <span class="mono hook-name">{{ hook.hook }}</span>
      <span class="badge" :class="hook.origin">{{ hook.origin }}</span>
      <span v-if="hook.returns === undefined && mode === 'trace'" class="hook-returns none"
        >returns the updated token</span
      >
      <code v-else class="hook-returns mono" :title="JSON.stringify(hook.returns, undefined, 2)">{{
        returnText(hook)
      }}</code>
    </li>
  </ul>
</template>

<style scoped>
.hooks {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hook {
  display: flex;
  align-items: baseline;
  gap: 7px;
  flex-wrap: wrap;
}

.hook-name {
  font-size: 12px;
  font-weight: 600;
}

.badge.user {
  color: var(--orange);
}

.badge.default {
  color: var(--text-dim);
}

.hook-returns {
  color: var(--text-dim);
  font-size: 11px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 0 5px;
  word-break: break-all;
}

.hook-returns.none {
  border: none;
  background: none;
  font-style: italic;
}
</style>
