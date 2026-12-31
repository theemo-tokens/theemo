<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';

import { displayValue, isColor, pretty } from '../lib/format';
import { propertyHistory, tokenSources, tokenTargets, tokenTrail } from '../lib/traces';
import TraceCard from './TraceCard.vue';

import type { SyncRun, SyncStep, TokenTrace } from '#/debug/types';

const props = defineProps<{
  run: SyncRun;
  selected: string | undefined;
}>();

const emit = defineEmits<{
  selectToken: [name: string];
  selectStep: [stepId: string];
}>();

interface TrailItem {
  step: SyncStep;
  trace: TokenTrace;
}

// a tool rail group: the tool heading sits atop with the rail's only dot,
// every step card carries one ::after connector (trunk + gentle radius +
// stub) whose endpoints resolve through CSS anchor positioning on the
// heading and step boxes
interface RailEntry {
  item: TrailItem;
  index: number;
  box: string;
  from: string;
}

interface RailGroup {
  owner: string;
  tool: string;
  items: RailEntry[];
}

// consecutive same-owner items share one rail; anchor names are document
// unique, hence the prefix. Anchors must be inside the connector's containing
// block, so heading and steps stay static and .rail-group is the tether
// surface
function buildRail(prefix: string, items: TrailItem[]): RailGroup[] {
  const groups: RailGroup[] = [];

  items.forEach((item, index) => {
    const box = `--${prefix}-b${index}`;
    const last = groups.at(-1);

    if (last && last.owner === item.step.owner) {
      const prev = last.items.at(-1);

      last.items.push({ item, index, box, from: prev ? prev.box : last.tool });
    } else {
      const tool = `--${prefix}-t${groups.length}`;

      groups.push({ owner: item.step.owner, tool, items: [{ item, index, box, from: tool }] });
    }
  });

  return groups;
}

const query = ref('');

const names = computed(() =>
  Object.keys(props.run.traces).filter((name) =>
    name.toLowerCase().includes(query.value.trim().toLowerCase())
  )
);

const current = computed(() => {
  const name = props.selected && props.run.traces[props.selected] ? props.selected : names.value[0];

  if (!name) {
    return;
  }

  const trail = tokenTrail(props.run, name);
  const readItems = trail.filter((item) => item.step.phase !== 'write');
  const writeItems = trail.filter((item) => item.step.phase === 'write');

  const lastReadOrLex = readItems.at(-1);
  let afterLexer: unknown;

  if (lastReadOrLex) {
    afterLexer = lastReadOrLex.trace.removed
      ? lastReadOrLex.trace.before
      : lastReadOrLex.trace.after;
  }

  const removed = lastReadOrLex?.trace.removed === true;
  const removalStep = removed ? lastReadOrLex?.step : undefined;

  return {
    name,
    trail,
    readItems,
    sources: tokenSources(props.run, name),
    targets: tokenTargets(props.run, name),
    readGroups: buildRail('th-r', readItems),
    writeGroups: buildRail('th-w', writeItems),
    properties: propertyHistory(props.run, name),
    afterLexer,
    removed,
    removalStep,
    touched: new Set(trail.map((item) => item.step.id)),
    createdHere: trail[0]?.trace.before === undefined
  };
});

function stepTitle(stepId: string): string {
  return props.run.steps.find((step) => step.id === stepId)?.label ?? stepId;
}

// collapsed step cards, keyed by pane + index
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

// element registry for the step cards, deliberately NOT reactive: a template
// function ref runs on every render, writing reactive state from it would
// trigger the render again and loop forever
const readEls = new Map<number, HTMLElement>();

function setReadEl(index: number, el: unknown): void {
  if (el instanceof HTMLElement) {
    readEls.set(index, el);
  } else {
    readEls.delete(index);
  }
}

// jump from the read flow chart down to a step card
function jumpToStep(index: number): void {
  const key = `r-${index}`;

  if (collapsed.value.has(key)) {
    toggle(key);
  }

  void nextTick(() => {
    readEls.get(index)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
</script>

<template>
  <div class="token-view">
    <aside class="panel side">
      <div class="panel-head">
        <input v-model="query" placeholder="filter tokens…" style="flex: 1" />
        <span class="badge">{{ names.length }}</span>
      </div>
      <div class="panel-body">
        <button
          v-for="name in names"
          :key="name"
          class="token-row"
          :class="{ selected: current?.name === name }"
          @click="emit('selectToken', name)"
        >
          <span class="name mono">{{ name }}</span>
          <span class="count">{{ run.traces[name].length }}</span>
        </button>
        <div v-if="names.length === 0" class="empty">no tokens</div>
      </div>
    </aside>

    <section v-if="current" class="panel detail">
      <div class="panel-head">
        <span class="mono title">{{ current.name }}</span>
        <span v-if="current.removed" class="badge removed">removed from the pipeline</span>
        <span class="spacer" />
        <span class="trail">
          <span
            v-for="step in run.steps"
            :key="step.id"
            class="trail-step"
            :class="[`phase-${step.phase}`, { off: !current.touched.has(step.id) }]"
            :title="step.label"
            >{{ step.id }}</span
          >
        </span>
      </div>

      <div class="detail-body">
        <!-- flow chart: sources -> the token -> written locations -->
        <section class="flow">
          <div class="flow-col left">
            <div
              v-for="node in current.sources"
              :key="`${node.tool}-${node.place}`"
              class="flow-node"
            >
              <span class="fchip">
                <b>{{ node.tool }}</b>
                <span class="mono place">{{ node.place }}</span>
              </span>
              <span class="stub" />
            </div>
            <div v-if="current.sources.length === 0" class="flow-node">
              <span class="fchip muted-chip">no source recorded</span>
              <span class="stub" />
            </div>
          </div>

          <div class="flow-token" :class="{ gone: current.removed }">
            <div class="tname-row" :title="current.name">
              <span class="tname mono">{{ current.name }}</span>
              <span v-if="current.removed" class="badge removed">removed</span>
            </div>
            <pre class="tjson">{{ pretty(current.afterLexer) }}</pre>
          </div>

          <div class="flow-col right">
            <div v-for="(node, i) in current.targets" :key="`${node.place}-${i}`" class="flow-node">
              <span class="stub" />
              <span class="fchip">
                <b>{{ node.tool }}</b>
                <span class="mono place">{{ node.place }}</span>
              </span>
            </div>
            <div v-if="current.removed" class="flow-node">
              <span class="stub" />
              <span class="fchip muted-chip gone-chip">never written</span>
            </div>
            <div v-else-if="current.targets.length === 0" class="flow-node">
              <span class="stub" />
              <span class="fchip muted-chip">no written location annotated</span>
            </div>
          </div>
        </section>

        <!-- the two pipelines, separated: read left, write right, each own scroll -->
        <div class="pipelines">
          <section class="pipe-pane read">
            <header class="pane-head">
              <span class="pane-title phase-read">Read pipeline</span>
              <span class="muted">{{ current.readItems.length }} steps</span>
            </header>

            <div class="pane-body">
              <!-- step flow, click jumps to the card -->
              <div class="mini-flow">
                <template v-for="(item, index) in current.readItems" :key="index">
                  <button
                    class="mini-step mono"
                    :class="[`phase-${item.step.phase}`, { dim: collapsed.has(`r-${index}`) }]"
                    :title="item.step.label"
                    @click="jumpToStep(index)"
                  >
                    {{ item.step.id }}
                  </button>
                  <span v-if="index < current.readItems.length - 1" class="mini-arrow">→</span>
                </template>
                <template v-if="current.readItems.length > 0">
                  <span class="mini-arrow">→</span>
                  <span class="mini-end" title="the resulting token">◉ token</span>
                </template>
              </div>

              <div class="rail">
                <section
                  v-for="group in current.readGroups"
                  :key="group.owner"
                  class="rail-group"
                  :style="{ '--tool': group.tool }"
                >
                  <h4 class="rail-owner">{{ group.owner }}</h4>
                  <div
                    v-for="entry in group.items"
                    :key="entry.index"
                    :ref="(el) => setReadEl(entry.index, el)"
                    class="anchor rail-step"
                    :style="{ '--box': entry.box, '--from': entry.from }"
                  >
                    <TraceCard
                      :trace="entry.item.trace"
                      :phase="entry.item.step.phase"
                      :step-id="entry.item.step.id"
                      :first="entry.index === 0"
                      :collapsed="collapsed.has(`r-${entry.index}`)"
                      @toggle="toggle(`r-${entry.index}`)"
                      @select-step="emit('selectStep', $event)"
                    />
                  </div>
                </section>
              </div>

              <div class="properties">
                <h3>Properties</h3>
                <p class="hint">
                  every property, with each step that shaped it<span v-if="current.createdHere">
                    · created during this run</span
                  >
                </p>
                <table class="props">
                  <tbody>
                    <tr v-for="property in current.properties" :key="property.key">
                      <td class="key mono">{{ property.key }}</td>
                      <td class="value mono">
                        <span
                          v-if="isColor(displayValue(JSON.stringify(property.value)))"
                          class="swatch"
                          :style="{ background: String(property.value) }"
                        />
                        <pre v-if="typeof property.value === 'object' && property.value !== null">{{
                          pretty(property.value)
                        }}</pre>
                        <template v-else>{{
                          displayValue(JSON.stringify(property.value))
                        }}</template>
                      </td>
                      <td class="origin">
                        <button
                          v-for="(change, ci) in property.changes"
                          :key="ci"
                          class="step-ref mono"
                          :class="change.kind"
                          :title="`${stepTitle(change.step)} · ${change.kind}`"
                          @click="emit('selectStep', change.step)"
                        >
                          {{ change.step }}
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section class="pipe-pane write">
            <header class="pane-head">
              <span class="pane-title phase-write">Write pipeline</span>
              <span class="muted">
                {{
                  current.removed
                    ? 'nothing written'
                    : `${current.writeGroups.reduce((sum, group) => sum + group.items.length, 0)} outputs in ${current.writeGroups.length} target${current.writeGroups.length === 1 ? '' : 's'}`
                }}
              </span>
            </header>

            <div class="pane-body">
              <p v-if="current.removed" class="hint removed-note">
                <span v-if="current.removalStep"
                  >Removed at <span class="mono">{{ current.removalStep.id }}</span> ({{
                    current.removalStep.label
                  }}) — no writer ever received this token.</span
                >
                <span v-else>This token was removed before writing.</span>
              </p>

              <template v-else-if="current.writeGroups.length">
                <div class="rail">
                  <section
                    v-for="group in current.writeGroups"
                    :key="group.owner"
                    class="rail-group"
                    :style="{ '--tool': group.tool }"
                  >
                    <h4 class="rail-owner">{{ group.owner }}</h4>
                    <div
                      v-for="entry in group.items"
                      :key="entry.index"
                      class="rail-step"
                      :style="{ '--box': entry.box, '--from': entry.from }"
                    >
                      <TraceCard
                        :trace="entry.item.trace"
                        :phase="entry.item.step.phase"
                        :step-id="entry.item.step.id"
                        :collapsed="collapsed.has(`w-${entry.index}`)"
                        @toggle="toggle(`w-${entry.index}`)"
                        @select-step="emit('selectStep', $event)"
                      />
                    </div>
                  </section>
                </div>
              </template>
              <p v-else class="hint write-hint">
                The writers received the token, but none annotated a per-token output.
              </p>
            </div>
          </section>
        </div>
      </div>
    </section>

    <section v-else class="panel detail">
      <div class="empty">No token in this run.</div>
    </section>
  </div>
</template>

<style scoped>
.token-view {
  flex: 1;
  display: flex;
  min-height: 0;
  width: 100%;
}

.side {
  width: 300px;
  flex: none;
  border-right: 1px solid var(--border);
  background: var(--bg-panel);
}

.detail {
  flex: 1;
  min-width: 0;
}

.title {
  font-weight: 600;
  font-size: 13px;
  word-break: break-all;
}

.trail {
  display: inline-flex;
  gap: 4px;
  flex-wrap: wrap;
  max-width: 52ch;
  justify-content: flex-end;
}

.trail-step {
  font-family: var(--mono);
  font-size: 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 0 5px;
  opacity: 0.9;
}

.trail-step.off {
  opacity: 0.22;
}

.token-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  align-items: center;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  border-radius: 0;
  padding: 5px 12px;
}

.token-row:hover {
  background: var(--bg-raised);
}

.token-row.selected {
  background: color-mix(in srgb, var(--accent) 14%, var(--bg));
}

.token-row .name {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.token-row .count {
  color: var(--text-dim);
  font-size: 11px;
}

/* detail is a fixed flow header plus two scrollable panes */

.detail .panel-body,
.detail-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 0;
}

/* flow chart */

.flow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 0;
  padding: 16px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(color-mix(in srgb, var(--bg-panel) 55%, transparent), transparent);
  flex: none;
}

.flow-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  position: relative;
  padding-block: 2px;
}

.flow-col.left {
  align-items: flex-end;
}

.flow-col.right {
  align-items: flex-start;
}

.flow-col.left::after,
.flow-col.right::before {
  content: '';
  position: absolute;
  top: 13px;
  bottom: 13px;
  width: 2px;
  background: var(--border);
  border-radius: 1px;
}

.flow-col.left::after {
  right: 0;
}

.flow-col.right::before {
  left: 0;
}

.flow-node {
  display: flex;
  align-items: center;
  min-height: 22px;
}

.stub {
  width: 14px;
  height: 2px;
  background: var(--border);
  flex: none;
}

.fchip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 340px;
  font-size: 11px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-panel);
  padding: 3px 9px;
}

.fchip b {
  color: var(--text-dim);
  font-weight: 600;
  white-space: nowrap;
}

.fchip .place {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-col.left .fchip {
  border-right: none;
  border-radius: 6px 0 0 6px;
}

.flow-col.right .fchip {
  border-left: none;
  border-radius: 0 6px 6px 0;
}

.muted-chip {
  color: var(--text-dim);
  font-style: italic;
  border-radius: 6px !important;
  border: 1px solid var(--border) !important;
}

.gone-chip {
  color: var(--red);
}

.flow-token {
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 1;
  border: 1px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, var(--bg-panel));
  border-radius: 10px;
  padding: 10px 14px;
  width: 300px;
  max-width: 40vw;
}

.flow-token.gone {
  border-color: var(--red);
  background: color-mix(in srgb, var(--red) 8%, var(--bg-panel));
}

.tname-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.tname {
  font-weight: 700;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.tjson {
  font-size: 11px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 8px;
  max-height: 220px;
  overflow: auto;
  text-align: left;
}

/* the separated pipelines */

.pipelines {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.pipe-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.pipe-pane + .pipe-pane {
  border-left: 1px solid var(--border);
}

.pane-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-panel);
  flex: none;
}

.pipe-pane.read .pane-head {
  box-shadow: inset 3px 0 0 var(--accent);
}

.pipe-pane.write .pane-head {
  box-shadow: inset 3px 0 0 var(--green);
}

.pane-title {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  font-weight: 700;
}

.pane-body {
  flex: 1;
  overflow: auto;
  min-height: 0;
}

.muted {
  color: var(--text-dim);
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
  font-size: 11px;
}

.hint {
  margin: 0 16px 10px;
  color: var(--text-dim);
  font-size: 11px;
}

.removed-note {
  margin: 12px 16px 0;
  border: 1px solid var(--red);
  border-radius: 8px;
  padding: 9px 12px;
  color: var(--red);
}

/* the read pane step flow */

.mini-flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  padding: 10px 14px;
  border-bottom: 1px dashed var(--border);
}

.mini-step {
  font-size: 10px;
  background: var(--bg-raised);
  border: 1px solid var(--border);
  border-radius: 5px;
  padding: 1px 7px;
}

.mini-step.dim {
  opacity: 0.55;
}

.mini-arrow {
  color: var(--text-dim);
  font-size: 11px;
}

.mini-end {
  font-size: 10px;
  font-family: var(--mono);
  color: var(--accent);
  border: 1px solid var(--accent);
  border-radius: 5px;
  padding: 1px 7px;
  white-space: nowrap;
}

.anchor {
  scroll-margin-top: 10px;
}

.properties {
  margin: 6px 14px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-panel);
  padding: 12px 14px;
}

.properties h3 {
  margin: 0 0 4px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-dim);
  font-weight: 600;
}

.properties .hint {
  margin: 0 0 10px;
}

.props {
  width: 100%;
  border-collapse: collapse;
}

.props td {
  padding: 5px 8px;
  border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  vertical-align: top;
}

.props .key {
  font-weight: 600;
  white-space: nowrap;
  width: 1%;
}

.props .value {
  word-break: break-all;
}

.props .value > span.swatch {
  vertical-align: middle;
  margin-right: 6px;
}

.props .value pre {
  margin: 2px 0;
}

.props .origin {
  width: 42%;
  text-align: right;
  line-height: 2;
}

.step-ref {
  background: none;
  border: none;
  color: var(--text-dim);
  font-size: 10px;
  padding: 0 2px;
  margin-left: 4px;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.step-ref:hover:not(:disabled) {
  color: var(--accent);
}

.step-ref.added {
  color: var(--green);
}

.step-ref.changed {
  color: var(--orange);
}

.step-ref.removed {
  color: var(--red);
  text-decoration: line-through dotted;
}

.write-hint {
  margin-top: 12px;
}

/* tool rails, shared by both panes: the tool sits atop with a single dot,
   the trunk moves down and each step exits into its card with one ::after
   connector whose gentle L-bend is pure border. Anchor positioning is
   Baseline Newly available, so the lines attach with anchor() and carry no
   fallback geometry. Chromium constraints found while proving this: anchor()
   must not sit inside calc() and only inset properties accept it, so the
   constants ride on margins; anchors must be inside the connector's
   containing block, so the group is static-flow with position: relative and
   the heading plus each step register anchor names */

.rail {
  margin: 14px 14px 20px;
}

.rail-group {
  position: relative;
}

.rail-group + .rail-group {
  margin-top: 26px;
}

.rail-owner {
  margin: 0 0 10px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-dim);
  font-weight: 700;
  anchor-name: var(--tool);
  display: flex;
  align-items: center;
}

/* the rail's single dot, beside the tool name */
.rail-owner::before {
  content: '';
  left: 1px;
  top: 2px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
  z-index: 2;
  margin-inline: 1px 14px;
}

.pipe-pane.write .rail-owner::before {
  background: var(--green);
}

.rail-step {
  anchor-name: var(--box);
  margin-left: 24px;
}

/* connector: a bordered box between two bare anchor() insets. The visible
   edges are border-left (trunk) and border-bottom (stub), with the corner
   between them rounded; top and right borders are transparent. The first
   connector starts under the tool dot (12px), later ones at the crossing row
   of the box above (16px); the bottom inset ends 1px past the own crossing,
   which straddles the stub over card-top + 16px */
.rail-step::after {
  content: '';
  position: absolute;
  z-index: -1;
  top: calc(anchor(var(--from) top) - 1px);
  bottom: calc(anchor(var(--box) top) - 20px);
  right: calc(anchor(var(--box) left) - 2px);
  left: 5px;

  border: 2px solid var(--border);
  border-block-start-color: transparent;
  border-inline-end-color: transparent;
  border-end-start-radius: 6px;
}

.rail-step:first-of-type::after {
  margin-top: 12px;
}
</style>
