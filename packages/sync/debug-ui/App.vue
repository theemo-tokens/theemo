<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

import PipelineView from './components/PipelineView.vue';
import TokenView from './components/TokenView.vue';
import { connect, useDebug } from './lib/connection';
import { formatTime } from './lib/format';
import { touchedByStep } from './lib/traces';

const { state, status, runError, run } = useDebug();

onMounted(connect);

type View = 'pipeline' | 'token';

const view = ref<View>('pipeline');
const selectedRunId = ref<number>();
const selectedStepId = ref<string>();
const panelToken = ref<string>();
const selectedToken = ref<string>();

const runs = computed(() => state.value.runs);
const current = computed(() => {
  const byId = runs.value.find((candidate) => candidate.id === selectedRunId.value);

  return byId ?? runs.value[0];
});

const touched = computed(() => (current.value ? touchedByStep(current.value) : {}));

const selectedStep = computed(() =>
  current.value?.steps.find((step) => step.id === selectedStepId.value)
);

// a new run is prepended (ids increase), follow it
watch(
  () => runs.value[0]?.id,
  (id, previous) => {
    if (id !== undefined && (previous === undefined || id > previous)) {
      selectedRunId.value = id;
      panelToken.value = undefined;
    }
  }
);

watch(current, (runNow) => {
  if (runNow && selectedStepId.value && !runNow.steps.some((s) => s.id === selectedStepId.value)) {
    selectedStepId.value = undefined;
    panelToken.value = undefined;
  }
});

const summary = computed(() => {
  if (!current.value) {
    return 'no run yet';
  }

  const duration = current.value.finishedAt
    ? ` · ${current.value.finishedAt - current.value.startedAt}ms`
    : '';

  return `run ${current.value.id} · ${current.value.status} · ${
    Object.keys(current.value.traces).length
  } tokens${duration}`;
});

function selectStep(stepId: string): void {
  selectedStepId.value = stepId;
  panelToken.value = undefined;
}

function openToken(name: string): void {
  selectedToken.value = name;
  view.value = 'token';
}

// selecting a step from the token trail jumps back to the pipeline panel
function focusStep(stepId: string): void {
  selectStep(stepId);
  view.value = 'pipeline';

  if (current.value && selectedToken.value) {
    const atStep = current.value.traces[selectedToken.value]?.some((t) => t.step === stepId);

    panelToken.value = atStep ? selectedToken.value : undefined;
  }
}
</script>

<template>
  <div class="app">
    <header class="header">
      <h1>theemo · sync debug</h1>
      <span class="chip" :class="current?.status ?? 'running'">
        <span class="dot" />
        {{ summary }}
      </span>
      <nav class="tabs">
        <button :class="{ active: view === 'pipeline' }" @click="view = 'pipeline'">
          Pipeline
        </button>
        <button :class="{ active: view === 'token' }" @click="view = 'token'">Token</button>
      </nav>
      <span class="spacer" />
      <span v-if="status !== 'connected'" class="chip error">
        <span class="dot" /> {{ status }}
      </span>
      <select v-if="runs.length > 1" v-model="selectedRunId" class="run-option">
        <option v-for="candidate in runs" :key="candidate.id" :value="candidate.id">
          #{{ candidate.id }} · {{ formatTime(candidate.startedAt) }} · {{ candidate.status }}
        </option>
      </select>
      <button :disabled="state.busy" @click="run()">
        {{ state.busy ? 'syncing…' : '▶ Run sync' }}
      </button>
    </header>

    <div v-if="state.configError" class="error-box">
      config reload failed, the last known config is still in use:
      <pre>{{ state.configError }}</pre>
    </div>

    <div v-if="runError" class="error-box">
      last run request failed:
      <pre>{{ runError }}</pre>
    </div>

    <div v-if="current" class="main">
      <PipelineView
        v-if="view === 'pipeline'"
        :run="current"
        :selected-step="selectedStep"
        :selected-token="panelToken"
        :touched="touched"
        @select-step="selectStep"
        @select-token="panelToken = $event"
        @open-token="openToken"
      />
      <TokenView
        v-else
        :run="current"
        :selected="selectedToken"
        @select-token="selectedToken = $event"
        @select-step="focusStep"
      />
    </div>

    <div v-else class="main">
      <div class="empty">Waiting for a sync run.</div>
    </div>

    <footer v-if="current" class="footer">
      <details>
        <summary class="mono">run config</summary>
        <p v-if="state.configError" class="config-error mono">
          last config reload failed, showing the config of the last good run:<br />{{
            state.configError
          }}
        </p>
        <pre>{{ JSON.stringify(current.config, undefined, 2) }}</pre>
      </details>
    </footer>
  </div>
</template>

<style scoped>
.main {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.config-error {
  color: var(--red);
  font-size: 11px;
  margin: 6px 0;
}
</style>
