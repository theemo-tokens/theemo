/**
 * The pipeline phase a debug step belongs to.
 *
 * - `read`: tokens are sourced from a reader tool
 * - `lex`: tokens are normalized, classified and filtered
 * - `write`: tokens are handed to a writer tool
 */
export type SyncPhase = 'read' | 'lex' | 'write';

/**
 * Lifecycle state of a run.
 */
export type SyncStatus = 'running' | 'done' | 'error';

/**
 * A config hook (or plugin method) that ran while handling a token, with its
 * return value, so the UI can explain the step by what was configured.
 */
export interface HookCall {
  /** Name of the hook, e.g. `parser.getNameFromStyle` or `config.filterToken` */
  hook: string;
  /** Whether the user configured it or a built-in default served */
  origin: 'user' | 'default';
  /**
   * What the hook returned for this token. Omit when the return value is the
   * annotated `after` state of the token itself.
   */
  returns?: unknown;
}

/**
 * One recorded step of the sync pipeline, e.g. `reader:figma`,
 * `lexer:normalize` or a tool specific step like `figma:parse:variables`.
 *
 * Steps are never recorded directly, they emerge from the first token
 * annotation at their id, so every step has changed at least one token.
 */
export interface SyncStep {
  /** Stable step id, tools should namespace it: `<tool>:<action>` */
  id: string;
  /** The tool this step belongs to, used to group the pipeline UI (e.g. `Figma reader`) */
  owner: string;
  /** The pipeline phase this step belongs to */
  phase: SyncPhase;
  /** Human readable description of what this step does */
  label: string;
  /** Epoch millis of when the step first appeared */
  startedAt: number;
  /** The config hooks this step executes */
  hooks?: HookCall[];
}

/**
 * One annotation about a single token at a single step.
 */
export interface TokenTrace {
  /** The step this annotation belongs to */
  step: string;
  /** Human readable description of what happened to the token */
  label: string;
  /** Epoch millis of the annotation */
  at: number;
  /** Serialized token state before the step */
  before?: unknown;
  /** Serialized token state after the step */
  after?: unknown;
  /** Set when the token was removed from the pipeline at this step */
  removed?: boolean;
  /**
   * Where the token was written (writer tools), e.g. a file path. The token
   * UI flow shows these as the write locations on the right.
   */
  location?: string;
  /** Why this happened: config values, style names, plugin ids, ... */
  details?: Record<string, unknown>;
  /** The config hooks that ran for this token at this step, with returns */
  hooks?: HookCall[];
}

/**
 * A single recorded `sync()` execution.
 */
export interface SyncRun {
  /** Incremental run id within one debug session */
  id: number;
  /** Epoch millis of the run start */
  startedAt: number;
  /** Epoch millis of the run end */
  finishedAt?: number;
  /** Lifecycle state */
  status: SyncStatus;
  /** Error message, when the run failed */
  error?: string;
  /** Serialized (and redacted) sync config of this run */
  config?: unknown;
  /** All recorded steps, in the order they were first seen */
  steps: SyncStep[];
  /** Token annotations by token name */
  traces: Record<string, TokenTrace[]>;
}

/**
 * Wire shape of one annotation, produced by the function returned from
 * {@link createTokenDebug} and consumed by `SyncTracker.trackToken`.
 */
export interface DebugTokenOptions {
  /** Name of the token this annotation is about */
  name: string;
  /** Stable step id, tools should namespace it: `<tool>:<action>` */
  step: string;
  /** The tool this annotation's step belongs to, defaults to the step prefix */
  owner?: string;
  /** What happened to the token in this step */
  label: string;
  /**
   * The label for the step itself, used when this annotation is the first at
   * that step. Keeps step labels tool-level while `label` stays token-level.
   */
  stepLabel?: string;
  /** The pipeline phase this annotation belongs to */
  phase: SyncPhase;
  /**
   * The token state before the step. When omitted, the last state recorded
   * for this token is used, `undefined` when this is the first annotation.
   */
  before?: unknown;
  /** The token state after the step */
  after?: unknown;
  /** Set to `true` when the token was removed from the pipeline */
  removed?: boolean;
  /**
   * Where the token was written, e.g. a file path. Writer tools set this so
   * the token UI flow can show tool + location for every output.
   */
  location?: string;
  /** Why this happened: config values, style names, plugin ids, ... */
  details?: Record<string, unknown>;
  /** The config hooks that ran for this token, with their return values */
  hooks?: HookCall[];
}

/**
 * Per-tool settings fixed once by {@link createTokenDebug}.
 */
export interface TokenDebugOptions {
  /** Display name of the tool, used to group its steps in the pipeline UI */
  tool: string;
  /** The pipeline phase every step recorded through this debug belongs to */
  phase: SyncPhase;
}

/**
 * Input for the function returned by {@link createTokenDebug}. The step id is
 * namespace relative, the owner and phase are filled by the debug itself.
 */
export interface TokenDebugInput extends Omit<DebugTokenOptions, 'owner' | 'phase' | 'step'> {
  /**
   * Step id relative to the debug namespace: a debug with namespace
   * `figma:reader` records `transform` as `figma:reader:transform`. Omit it
   * when the namespace is the whole step id (a tool with a single step).
   */
  step?: string;
}

/**
 * A token annotation function bound to a namespace, created by
 * {@link createTokenDebug}.
 */
export interface DebugToken {
  (input: TokenDebugInput): void;
  /** The bound namespace, e.g. `figma:reader` */
  readonly namespace: string;
}

/**
 * The debug data the devtools UI reads from.
 *
 * `@theemo/sync` implements this with its internal tracker when `debug: true`
 * is set in the sync config.
 */
export interface SyncDebugSource {
  /**
   * A serializable snapshot of all recorded runs, newest first.
   */
  getRuns(): SyncRun[];
  /**
   * Whether a sync run is currently in progress.
   */
  isBusy(): boolean;
  /**
   * Message of the most recent failed config reload, `undefined` when the
   * config currently in use loaded cleanly.
   */
  getConfigError(): string | undefined;
  /**
   * Register a listener that is called whenever runs changed.
   *
   * @returns a function to unsubscribe
   */
  subscribe(listener: () => void): () => void;
}
