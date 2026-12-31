<script setup lang="ts">
import { computed } from 'vue';

import { diffSnapshots } from '../lib/diff';
import { pretty } from '../lib/format';
import HookList from './HookList.vue';

import type { SyncRun, SyncStep, TokenTrace } from '#/debug/types';

const props = defineProps<{
  run: SyncRun;
  name: string;
  step: SyncStep;
}>();

const emit = defineEmits<{
  openToken: [name: string];
  close: [];
}>();

// a step can touch the same token more than once (base entry and modifier
// contexts of a constrained token share the write step id)
const stepTraces = computed<TokenTrace[]>(
  () => props.run.traces[props.name]?.filter((candidate) => candidate.step === props.step.id) ?? []
);

const isCreation = (trace: TokenTrace): boolean => trace.before === undefined;

function traceState(trace: TokenTrace): unknown {
  return trace.removed ? trace.before : trace.after;
}

function traceDiffs(trace: TokenTrace): ReturnType<typeof diffSnapshots> {
  return diffSnapshots(trace.before, trace.removed ? undefined : trace.after);
}
</script>

<template>
  <aside v-if="stepTraces.length" class="token-panel">
    <div class="panel-head">
      <span class="mono name">{{ name }}</span>
      <span class="badge mono">{{ step.phase }}</span>
      <span class="spacer" />
      <button class="close" title="close" @click="emit('close')">✕</button>
    </div>

    <div class="panel-body">
      <p class="at-step mono">{{ step.label }}</p>

      <article v-for="(trace, ti) in stepTraces" :key="ti" class="trace-block">
        <section v-if="isCreation(trace) && trace.details" class="block">
          <h4>Source</h4>
          <pre>{{ pretty(trace.details) }}</pre>
        </section>

        <section class="block">
          <h4>Token at this point</h4>
          <pre class="state">{{ pretty(traceState(trace)) }}</pre>
        </section>

        <section class="block">
          <h4>Changes here</h4>
          <ul v-if="traceDiffs(trace).length" class="change-list">
            <li v-for="diff in traceDiffs(trace)" :key="diff.path" class="diff" :class="diff.kind">
              <span class="path mono">{{ diff.path }}</span>
              <span v-if="diff.from !== undefined" class="from mono">{{ diff.from }}</span>
              <span v-if="diff.to !== undefined" class="to mono">{{ diff.to }}</span>
            </li>
          </ul>
          <p v-else class="muted">No change to this token at this step.</p>
        </section>

        <section v-if="trace.hooks?.length" class="block">
          <h4>Config hooks</h4>
          <HookList :hooks="trace.hooks" />
        </section>

        <section v-if="!isCreation(trace) && trace.details" class="block">
          <h4>Context</h4>
          <pre>{{ pretty(trace.details) }}</pre>
        </section>
      </article>

      <button class="open-token" @click="emit('openToken', name)">Open full token history →</button>
    </div>
  </aside>
</template>

<style scoped>
.token-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: 1px solid var(--border);
  background: var(--bg-panel);
  width: 400px;
  flex: none;
}

.panel-head {
  padding: 10px 14px;
}

.panel-body {
  padding: 12px 14px 20px;
}

.name {
  font-weight: 600;
  font-size: 12px;
  word-break: break-all;
}

.close {
  background: none;
  border: none;
  color: var(--text-dim);
  font-size: 14px;
}

.at-step {
  margin: 0 0 12px;
  color: var(--text-dim);
  font-size: 11px;
}

/* separator when a step wrote the same token to several places */

.trace-block + .trace-block {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--border);
}

.block {
  margin-bottom: 16px;
}

.block h4 {
  margin: 0 0 6px;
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
  overflow: auto;
  max-height: 280px;
}

.change-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.change-list .diff {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  align-items: baseline;
}

.change-list .path {
  color: var(--text-dim);
}

.change-list .from {
  color: var(--red);
  text-decoration: line-through;
}

.change-list .added .to {
  color: var(--green);
}

.change-list .changed .to {
  color: var(--green);
}

.change-list .removed .to {
  display: none;
}

.muted {
  color: var(--text-dim);
  font-size: 12px;
  margin: 0;
}

.open-token {
  margin-top: 2px;
  align-self: flex-start;
}
</style>
