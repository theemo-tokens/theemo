import { describeError, serializeValue, tokenBaseline } from './serialize';

import type {
  HookCall,
  SyncDebugSource,
  SyncPhase,
  SyncRun,
  SyncStep,
  DebugTokenOptions,
  TokenTrace
} from './types';

/** Runs older than this are dropped from a debug session */
const MAX_RUNS = 20;

/**
 * Fallback owner when an annotation does not name one: the step prefix, with
 * the `reader:`/`writer:` prefixed steps belonging to their tool.
 */
function ownerFromStep(step: string): string {
  const [head, second] = step.split(':');

  if ((head === 'reader' || head === 'writer') && second) {
    return second;
  }

  return head;
}

/** Serialize hook return values into wire-safe shapes. */
function serializeHooks(hooks: HookCall[]): HookCall[] {
  return hooks.map(({ hook, origin, returns }) => ({
    hook,
    origin,
    returns: returns === undefined ? undefined : serializeValue(returns)
  }));
}

/**
 * Collects the token annotations of the sync runs of one debug session.
 * `sync()` creates it when `debug: true` is set and the devtools server (see
 * `devframe.ts`) mirrors it to the browser UI.
 *
 * Steps are not recorded directly, they emerge from the token annotations: a
 * step exists exactly where at least one token was touched, so steps where
 * nothing happens never appear.
 *
 * All recorded values are already serialized plain objects, so the run tree
 * can be sent over the wire as it is.
 */
export class SyncTracker implements SyncDebugSource {
  private runs: SyncRun[] = [];
  private activeRun?: SyncRun;
  private lastSnapshot = new Map<string, unknown>();
  private listeners = new Set<() => void>();
  private configError?: string;

  getRuns(): SyncRun[] {
    return this.runs;
  }

  isBusy(): boolean {
    return this.activeRun !== undefined;
  }

  getConfigError(): string | undefined {
    return this.configError;
  }

  /**
   * Attach or clear the config reload failure shown by the UI as a banner.
   * The CLI reports a broken `theemo.config.js` here when a watched reload
   * could not be evaluated; the last known config stays in use.
   *
   * @param message error text, `undefined` to clear
   */
  setConfigError(message: string | undefined): void {
    this.configError = message;
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Begin a run.
   *
   * @param config the sync config (serialized and redacted into the run)
   */
  startRun(config: unknown): void {
    if (this.activeRun) {
      throw new Error('[sync] a sync run is already in progress');
    }

    const run: SyncRun = {
      id: (this.runs[0]?.id ?? 0) + 1,
      startedAt: Date.now(),
      status: 'running',
      config: serializeValue(config),
      steps: [],
      traces: {}
    };

    this.runs.unshift(run);
    this.runs.splice(MAX_RUNS);
    this.activeRun = run;
    this.lastSnapshot.clear();
    this.notify();
  }

  /**
   * Finish the active run.
   *
   * @param error when given, the run is marked as failed
   */
  endRun(error?: unknown): void {
    if (!this.activeRun) {
      return;
    }

    const run = this.activeRun;

    run.status = error === undefined ? 'done' : 'error';
    run.finishedAt = Date.now();

    if (error !== undefined) {
      run.error = describeError(error);
    }

    this.activeRun = undefined;
    this.notify();
  }

  /**
   * Record what a step did to a single token.
   *
   * `before` defaults to the state of the last annotation for that token.
   * Annotations where the state did not change are dropped, so tools can
   * annotate every branch unconditionally and only real changes show up.
   *
   * @param input the token annotation
   */
  trackToken(input: DebugTokenOptions): void {
    const run = this.activeRun;

    if (!run) {
      return;
    }

    const after = input.after === undefined ? undefined : tokenBaseline(input.after);
    const before =
      input.before === undefined ? this.lastSnapshot.get(input.name) : tokenBaseline(input.before);

    if (
      input.removed !== true &&
      (after === undefined || JSON.stringify(before) === JSON.stringify(after))
    ) {
      // nothing known about the token, or the step did not touch it
      return;
    }

    // the step appears the first time a token is really touched here
    this.ensureStep(run, input.step, {
      phase: input.phase,
      owner: input.owner,
      label: input.stepLabel ?? input.label,
      hooks: input.hooks
    });

    const trace: TokenTrace = {
      step: input.step,
      label: input.label,
      at: Date.now(),
      before,
      after,
      removed: input.removed,
      location: typeof input.location === 'string' ? input.location : undefined,
      details:
        input.details === undefined
          ? undefined
          : (serializeValue(input.details) as Record<string, unknown>),
      hooks: input.hooks === undefined ? undefined : serializeHooks(input.hooks)
    };

    (run.traces[input.name] ??= []).push(trace);

    if (input.removed === true) {
      this.lastSnapshot.delete(input.name);
    } else if (after !== undefined) {
      this.lastSnapshot.set(input.name, after);
    }

    this.notify();
  }

  private ensureStep(
    run: SyncRun,
    id: string,
    create: { phase: SyncPhase; owner?: string; label: string; hooks?: HookCall[] }
  ): SyncStep {
    let step = run.steps.find((candidate) => candidate.id === id);

    if (!step) {
      step = {
        id,
        owner: create.owner ?? ownerFromStep(id),
        phase: create.phase,
        label: create.label,
        startedAt: Date.now()
      };

      if (create.hooks) {
        // step level keeps name and origin only, returns belong to the trace
        step.hooks = create.hooks.map(({ hook, origin }) => ({ hook, origin }));
      }

      run.steps.push(step);
    }

    return step;
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
