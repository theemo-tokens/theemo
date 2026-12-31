import type { SyncPhase, SyncRun, SyncStep, TokenTrace } from '#/debug/types';

/** One token and the trace recorded for it at a step. */
export interface StepChange {
  name: string;
  trace: TokenTrace;
}

/**
 * All tokens a step recorded a change for, in pipeline order.
 *
 * @param run the run to read
 * @param stepId the selected step
 */
export function stepChanges(run: SyncRun, stepId: string): StepChange[] {
  const changes: StepChange[] = [];

  for (const [name, traces] of Object.entries(run.traces)) {
    for (const trace of traces) {
      if (trace.step === stepId) {
        changes.push({ name, trace });
      }
    }
  }

  return changes;
}

/**
 * How many tokens each step touched, used to mark dead steps.
 */
export function touchedByStep(run: SyncRun): Record<string, number> {
  const counts = new Map<string, number>();

  for (const traces of Object.values(run.traces)) {
    for (const trace of traces) {
      counts.set(trace.step, (counts.get(trace.step) ?? 0) + 1);
    }
  }

  return Object.fromEntries(counts);
}

/**
 * One node of the token flow chart: a tool and what it read from or wrote
 * to, linked to the step that recorded it.
 */
export interface FlowNode {
  tool: string;
  place: string;
  step: string;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

function asName(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/**
 * A short human place for a read trace: the source files, the style, the
 * variable or the node the token was parsed from.
 */
function readPlace(trace: TokenTrace, fallback: string): string {
  const details = asRecord(trace.details);

  if (!details) {
    return fallback;
  }

  const direct = asName(details.source);

  if (direct) {
    return direct;
  }

  for (const kind of ['style', 'variable', 'collection', 'node']) {
    const name = asName(asRecord(details[kind])?.name);

    if (name) {
      return `${kind} "${name}"`;
    }
  }

  return fallback;
}

/**
 * Whether a read trace is where the token was read from: a creation, a parse
 * step, or a trace naming its source. Resolve and config steps are excluded.
 */
function isSourceStep(step: SyncStep, trace: TokenTrace): boolean {
  if (step.id.includes(':resolve:')) {
    return false;
  }

  if (step.id.includes(':variable-config')) {
    return false;
  }

  if (trace.before === undefined) {
    return true;
  }

  if (step.id.includes(':parse:')) {
    return true;
  }

  return typeof trace.details?.source === 'string';
}

/**
 * The sources a token was read from: where it entered the pipeline. A tool
 * can contribute several (a Figma token may come from a style and a
 * variable), so nodes are deduped by tool and place.
 */
export function tokenSources(run: SyncRun, name: string): FlowNode[] {
  const stepById = new Map(run.steps.map((step) => [step.id, step]));
  const seen = new Set<string>();
  const nodes: FlowNode[] = [];

  for (const trace of run.traces[name] ?? []) {
    const step = stepById.get(trace.step);

    if (step?.phase !== 'read' || !isSourceStep(step, trace)) {
      continue;
    }

    const place = readPlace(trace, step.label);
    const key = `${step.owner}:${place}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    nodes.push({ tool: step.owner, place, step: step.id });
  }

  return nodes;
}

/**
 * The locations a token was written to: every write phase trace, tool plus
 * the file it landed in. A constrained token shows one node per written
 * place (base entry and each modifier context).
 */
export function tokenTargets(run: SyncRun, name: string): FlowNode[] {
  const stepById = new Map(run.steps.map((step) => [step.id, step]));

  return (run.traces[name] ?? [])
    .map((trace) => ({ trace, step: stepById.get(trace.step) }))
    .filter((item): item is { trace: TokenTrace; step: SyncStep } => item.step?.phase === 'write')
    .map(({ trace, step }) => ({
      tool: step.owner,
      place:
        trace.location ??
        asName(asRecord(trace.details)?.file) ??
        asName(asRecord(trace.details)?.source) ??
        trace.label,
      step: step.id
    }));
}

/** Mirrors the tracker fallback for steps that never got declared. */
function ownerFromStep(step: string): string {
  const [head, second] = step.split(':');

  if ((head === 'reader' || head === 'writer') && second) {
    return second;
  }

  return head;
}

/**
 * The steps of a run grouped phase first, then by owning tool, used by the
 * pipeline sidebar. Phases come in pipeline order, tools in order of first
 * appearance within their phase.
 */
export interface PhaseGroup {
  phase: SyncPhase;
  tools: { owner: string; steps: SyncStep[] }[];
}

export function phaseGroups(run: SyncRun): PhaseGroup[] {
  const phases: SyncPhase[] = ['read', 'lex', 'write'];
  const groups: PhaseGroup[] = [];

  for (const phase of phases) {
    const steps = run.steps.filter((step) => step.phase === phase);

    if (steps.length === 0) {
      continue;
    }

    const byOwner = new Map<string, SyncStep[]>();

    for (const step of steps) {
      const found = byOwner.get(step.owner);

      if (found) {
        found.push(step);
      } else {
        byOwner.set(step.owner, [step]);
      }
    }

    groups.push({
      phase,
      tools: [...byOwner.entries()].map(([owner, toolSteps]) => ({ owner, steps: toolSteps }))
    });
  }

  return groups;
}

/**
 * One step that measurably changed a property of a token.
 */
export interface PropertyChange {
  step: string;
  kind: 'added' | 'changed' | 'removed';
}

/**
 * A property of a token with its full origin story: the latest value, plus
 * every read/lex step that introduced or changed it. Write steps are left
 * out, they record the tool's file format, not the token.
 */
export interface TokenProperty {
  key: string;
  value: unknown;
  changes: PropertyChange[];
}

function shallow(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

function changeKind(
  oldJson: string | undefined,
  newJson: string | undefined
): PropertyChange['kind'] {
  if (newJson === undefined) {
    return 'removed';
  }

  if (oldJson === undefined) {
    return 'added';
  }

  return 'changed';
}

/**
 * Properties collected across the token's read/lex traces. The `latest value
 * wins` view alone would only ever point at the last lexer stage, so each
 * property carries every step that shaped it.
 */
export function propertyHistory(run: SyncRun, name: string): TokenProperty[] {
  const stepById = new Map(run.steps.map((step) => [step.id, step]));
  const latest = new Map<string, unknown>();
  const changes = new Map<string, PropertyChange[]>();

  for (const trace of run.traces[name] ?? []) {
    const step = stepById.get(trace.step);

    if (!step || step.phase === 'write') {
      continue;
    }

    const before = shallow(trace.before) ?? {};
    const after = trace.removed ? undefined : shallow(trace.after);

    for (const key of new Set([...Object.keys(before), ...Object.keys(after ?? {})])) {
      const oldJson = key in before ? JSON.stringify(before[key]) : undefined;
      const newJson = after && key in after ? JSON.stringify(after[key]) : undefined;

      if (oldJson === newJson) {
        continue;
      }

      const kind = changeKind(oldJson, newJson);

      const found = changes.get(key);
      const change: PropertyChange = { step: step.id, kind };

      if (found) {
        found.push(change);
      } else {
        changes.set(key, [change]);
      }

      if (after && key in after) {
        latest.set(key, after[key]);
      } else {
        latest.delete(key);
      }
    }
  }

  return [...changes.entries()].map(([key, keyChanges]) => ({
    key,
    value: latest.get(key),
    changes: keyChanges
  }));
}

/**
 * The traces of a token with their steps, in the order they were recorded
 * (a token can be touched twice at one step, e.g. two modifier contexts).
 */
export function tokenTrail(run: SyncRun, name: string): { step: SyncStep; trace: TokenTrace }[] {
  const byId = new Map(run.steps.map((step) => [step.id, step]));

  return (run.traces[name] ?? []).map((trace) => ({
    step: byId.get(trace.step) ?? {
      id: trace.step,
      owner: ownerFromStep(trace.step),
      phase: 'lex',
      label: trace.label,
      startedAt: trace.at
    },
    trace
  }));
}
