<script setup lang="ts">
import { computed, ref } from 'vue';

import { diffSnapshots } from '../lib/diff';
import { displayValue, isColor } from '../lib/format';
import { phaseGroups, stepChanges } from '../lib/traces';
import HookList from './HookList.vue';
import TokenPanel from './TokenPanel.vue';

import type { HookCall, SyncRun, SyncStep } from '#/debug/types';

const props = defineProps<{
  run: SyncRun;
  selectedStep: SyncStep | undefined;
  selectedToken: string | undefined;
  touched: Record<string, number>;
}>();

const emit = defineEmits<{
  selectStep: [stepId: string];
  selectToken: [name: string | undefined];
  openToken: [name: string];
}>();

const PHASE_LABELS = { read: 'Read', lex: 'Lex', write: 'Write' } as const;

const groups = computed(() => phaseGroups(props.run));

// every tool group starts expanded, clicking the header folds it away
const collapsed = ref(new Set<string>());

function toggle(key: string): void {
  const next = new Set(collapsed.value);

  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }

  collapsed.value = next;
}

const changes = computed(() => {
  if (!props.selectedStep) {
    return [];
  }

  return stepChanges(props.run, props.selectedStep.id).map((change) => ({
    ...change,
    diffs: diffSnapshots(change.trace.before, change.trace.removed ? undefined : change.trace.after)
  }));
});

/**
 * The hooks a step runs: its declared hooks, completed with hooks that only
 * showed up on token traces (aggregated names, no per-token returns here).
 */
const stepHooks = computed<HookCall[]>(() => {
  const byName = new Map<string, HookCall>();

  for (const hook of props.selectedStep?.hooks ?? []) {
    byName.set(hook.hook, { hook: hook.hook, origin: hook.origin });
  }

  for (const change of changes.value) {
    for (const hook of change.trace.hooks ?? []) {
      if (!byName.has(hook.hook)) {
        byName.set(hook.hook, { hook: hook.hook, origin: hook.origin });
      }
    }
  }

  return [...byName.values()];
});

function title(owner: string): string {
  return owner.charAt(0).toUpperCase() + owner.slice(1);
}
</script>

<template>
  <div class="pipeline">
    <aside class="panel side steps">
      <div class="panel-head">Pipeline</div>
      <div class="panel-body">
        <section v-for="group in groups" :key="group.phase" class="phase-section">
          <h3 class="phase-head" :class="`phase-${group.phase}`">
            {{ PHASE_LABELS[group.phase] }}
          </h3>

          <div v-for="tool in group.tools" :key="tool.owner" class="tool-group">
            <button class="tool-head" @click="toggle(`${group.phase}:${tool.owner}`)">
              <span
                class="chevron"
                :class="{ closed: collapsed.has(`${group.phase}:${tool.owner}`) }"
                >▾</span
              >
              <span class="tool-name">{{ title(tool.owner) }}</span>
              <span class="tool-count">{{ tool.steps.length }}</span>
            </button>

            <div v-if="!collapsed.has(`${group.phase}:${tool.owner}`)" class="tool-steps">
              <button
                v-for="step in tool.steps"
                :key="step.id"
                class="step-card"
                :class="{ selected: selectedStep?.id === step.id }"
                :title="step.label"
                @click="emit('selectStep', step.id)"
              >
                <div class="step-id mono">{{ step.id }}</div>
                <div class="meta">
                  <span>{{ touched[step.id] }} changed</span>
                </div>
              </button>
            </div>
          </div>
        </section>
      </div>
    </aside>

    <section class="panel step-detail">
      <template v-if="selectedStep">
        <div class="panel-head step-detail-head">
          <div class="step-heading">
            <span class="step-id mono">{{ selectedStep.id }}</span>
            <span class="step-sub">{{ selectedStep.label }}</span>
          </div>
          <span class="spacer" />
          <span class="badge owner-badge mono">{{ selectedStep.owner }}</span>
          <span class="badge phase-badge" :class="`phase-${selectedStep.phase}`">
            {{ selectedStep.phase }}
          </span>
          <span class="badge">{{ changes.length }} changed tokens</span>
        </div>

        <div class="panel-body">
          <div v-if="stepHooks.length" class="step-hooks">
            <h4>Config hooks executed here</h4>
            <HookList :hooks="stepHooks" mode="step" />
          </div>
          <p v-else class="muted">No config hooks run in this step.</p>

          <table class="changes">
            <tbody>
              <tr
                v-for="(change, i) in changes"
                :key="`${change.name}-${i}`"
                :class="{ active: selectedToken === change.name }"
                @click="emit('selectToken', change.name)"
              >
                <td class="token mono">
                  {{ change.name }}
                  <span v-if="change.trace.removed" class="badge removed">removed</span>
                </td>
                <td class="diffs">
                  <span
                    v-for="diff in change.diffs.slice(0, 4)"
                    :key="diff.path"
                    class="diff"
                    :class="diff.kind"
                  >
                    <span
                      v-if="isColor(diff.to ?? '')"
                      class="swatch"
                      :style="{ background: diff.to }"
                    />
                    <span class="path">{{ diff.path }}</span>
                    <span class="arrow">→</span>
                    <span v-if="diff.kind !== 'added' && diff.from !== undefined" class="from">{{
                      displayValue(diff.from)
                    }}</span>
                    <span v-if="diff.kind !== 'removed' && diff.to !== undefined" class="to">{{
                      displayValue(diff.to)
                    }}</span>
                  </span>
                  <span v-if="change.diffs.length > 4" class="diff more"
                    >+{{ change.diffs.length - 4 }} more</span
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div v-else class="empty">Select a step to see what it does and which tokens it changed.</div>
    </section>

    <TokenPanel
      v-if="
        selectedStep &&
        selectedToken &&
        run.traces[selectedToken]?.some((t) => t.step === selectedStep.id)
      "
      :run="run"
      :name="selectedToken"
      :step="selectedStep"
      @open-token="emit('openToken', $event)"
      @close="emit('selectToken', undefined)"
    />
  </div>
</template>

<style scoped>
.pipeline {
  flex: 1;
  display: flex;
  min-height: 0;
  width: 100%;
}

.steps {
  width: 320px;
  flex: none;
  border-right: 1px solid var(--border);
  background: var(--bg-panel);
}

.step-detail {
  flex: 1;
  min-width: 0;
}

.phase-section {
  padding: 4px 0 6px;
}

.phase-head {
  margin: 8px 14px 2px;
  font-size: 10px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  font-weight: 700;
}

.tool-group {
  padding: 2px 8px 2px;
}

.tool-head {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  border-radius: 6px;
  padding: 5px 8px;
  font-weight: 600;
}

.tool-head:hover {
  background: var(--bg-raised);
}

.chevron {
  display: inline-block;
  transition: transform 0.15s ease;
  color: var(--text-dim);
}

.chevron.closed {
  transform: rotate(-90deg);
}

.tool-count {
  margin-left: auto;
  color: var(--text-dim);
  font-size: 11px;
  font-family: var(--mono);
}

.tool-steps {
  padding-top: 2px;
}

.step-card {
  display: block;
  width: 100%;
  text-align: left;
  background: var(--bg-raised);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 7px 10px;
  margin: 0 0 6px;
}

.step-card.selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.step-card .step-id {
  font-weight: 600;
  font-size: 11.5px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.step-card .meta {
  color: var(--text-dim);
  font-size: 11px;
  margin-top: 2px;
  font-family: var(--mono);
}

/* detail header: step id with its human label underneath, badges on the right */
.step-heading {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.step-detail-head .step-id {
  font-weight: 700;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.step-sub {
  color: var(--text-dim);
  font-size: 11.5px;
}

.owner-badge {
  white-space: nowrap;
}

.phase-badge {
  text-transform: uppercase;
  letter-spacing: 0.5px;
  white-space: nowrap;
}

.step-detail-head .phase-badge.phase-read {
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
}

.step-detail-head .phase-badge.phase-lex {
  color: var(--purple);
  border-color: color-mix(in srgb, var(--purple) 45%, var(--border));
}

.step-detail-head .phase-badge.phase-write {
  color: var(--green);
  border-color: color-mix(in srgb, var(--green) 45%, var(--border));
}

.step-hooks {
  margin: 4px 12px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-panel);
  padding: 9px 12px;
}

.step-hooks h4 {
  margin: 0 0 6px;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-dim);
  font-weight: 600;
}

.muted {
  color: var(--text-dim);
  font-size: 12px;
  margin: 4px 12px;
}

.changes {
  width: 100%;
  border-collapse: collapse;
}

.changes tr {
  border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  cursor: pointer;
}

.changes tr:hover,
.changes tr.active {
  background: var(--bg-raised);
}

.changes tr.active {
  box-shadow: inset 2px 0 0 var(--accent);
}

.changes td {
  padding: 7px 12px;
  vertical-align: top;
}

.changes td.token {
  white-space: nowrap;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.changes .diffs {
  margin: 0;
}
</style>
