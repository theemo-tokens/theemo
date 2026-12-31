<script setup lang="ts">
import { computed } from 'vue';

import { diffSnapshots } from '../lib/diff';
import { displayValue, formatTime, pretty } from '../lib/format';
import HookList from './HookList.vue';

import type { SyncPhase, TokenTrace } from '#/debug/types';

const props = defineProps<{
  trace: TokenTrace;
  phase: SyncPhase;
  stepId: string;
  first?: boolean;
  collapsed?: boolean;
}>();

const emit = defineEmits<{
  selectStep: [stepId: string];
  toggle: [];
}>();

const diffs = computed(() =>
  diffSnapshots(props.trace.before, props.trace.removed ? undefined : props.trace.after)
);

const isCreation = computed(() => props.first && props.trace.before === undefined);
</script>

<template>
  <div class="trace" :class="{ folded: collapsed }">
    <div
      class="trace-head"
      role="button"
      tabindex="0"
      :title="collapsed ? 'expand step' : 'collapse step'"
      @click="emit('toggle')"
      @keydown.enter="emit('toggle')"
    >
      <span class="chevron" :class="{ closed: collapsed }">▾</span>
      <span class="chip" :class="`phase-${phase}`"> <span class="dot" />{{ phase }} </span>
      <button
        class="step-link mono"
        title="show this step in the pipeline"
        @click.stop="emit('selectStep', stepId)"
      >
        {{ trace.label }}
      </button>
      <span v-if="trace.removed" class="badge removed">removed</span>
      <span v-else-if="isCreation" class="badge created">created here</span>
      <span v-else-if="diffs.length === 0" class="badge">unchanged here</span>
      <span v-if="collapsed && diffs.length" class="badge count-hint">
        {{ diffs.length }} change{{ diffs.length === 1 ? '' : 's' }}
      </span>
      <span class="time">{{ formatTime(trace.at) }}</span>
    </div>

    <div v-if="!collapsed" class="trace-body">
      <section v-if="trace.hooks?.length" class="block">
        <h4>Config hooks</h4>
        <HookList :hooks="trace.hooks" />
      </section>

      <section v-if="diffs.length" class="block">
        <h4>Changed</h4>
        <div class="diffs">
          <span v-for="diff in diffs" :key="diff.path" class="diff" :class="diff.kind">
            <span class="path">{{ diff.path }}</span>
            <span class="arrow">→</span>
            <span v-if="diff.kind !== 'added' && diff.from !== undefined" class="from">
              {{ displayValue(diff.from) }}
            </span>
            <span v-if="diff.kind !== 'removed' && diff.to !== undefined" class="to">
              {{ displayValue(diff.to) }}
            </span>
          </span>
        </div>
      </section>

      <section v-if="isCreation && trace.details" class="block">
        <h4>Source</h4>
        <pre>{{ pretty(trace.details) }}</pre>
      </section>

      <section v-else-if="trace.details" class="block">
        <h4>Context</h4>
        <pre>{{ pretty(trace.details) }}</pre>
      </section>

      <div class="snapshots">
        <div class="snapshot">
          <h4>before</h4>
          <pre>{{
            trace.before === undefined ? '(not in the pipeline yet)' : pretty(trace.before)
          }}</pre>
        </div>
        <div class="snapshot">
          <h4>after</h4>
          <pre>{{
            trace.removed
              ? '(removed)'
              : trace.after === undefined
                ? '(unchanged)'
                : pretty(trace.after)
          }}</pre>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.trace {
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-panel);
  margin-bottom: 12px;
  overflow: hidden;
}

.trace-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  flex-wrap: wrap;
  user-select: none;
}

.trace:not(.folded) .trace-head {
  border-bottom: 1px solid var(--border);
}

.trace.folded .trace-head {
  border-bottom: none;
}

.chevron {
  display: inline-block;
  color: var(--text-dim);
  transition: transform 0.15s ease;
  font-size: 11px;
}

.chevron.closed {
  transform: rotate(-90deg);
}

.count-hint {
  color: var(--text-dim);
}

.trace-head .time {
  margin-left: auto;
  color: var(--text-dim);
  font-size: 11px;
  font-family: var(--mono);
}

.step-link {
  background: none;
  border: none;
  padding: 0;
  font-weight: 600;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.step-link:hover:not(:disabled) {
  color: var(--accent);
}

.badge.created {
  color: var(--green);
}

.trace-body {
  padding: 10px 12px;
}

.block {
  margin-bottom: 12px;
}

.block h4 {
  margin: 0 0 5px;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-dim);
  font-weight: 600;
}

.block pre {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 8px;
}

.diffs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.snapshots {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.snapshots h4 {
  margin: 0 0 4px;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-dim);
  font-weight: 600;
}

.snapshots pre {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 8px;
  max-height: 360px;
  overflow: auto;
}
</style>
