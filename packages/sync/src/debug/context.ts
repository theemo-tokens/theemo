import type { SyncTracker } from './tracker';
import type { DebugTokenOptions, DebugToken, TokenDebugInput, TokenDebugOptions } from './types';

/**
 * The tracker of the sync run that is currently executing, if any.
 *
 * Tools are constructed by users outside of sync and only get `read()` /
 * `write()` called, so annotation reaches them through this ambient slot
 * instead of a parameter.
 */
let activeTracker: SyncTracker | undefined;

/** @internal */
export function setActiveTracker(tracker: SyncTracker | undefined): void {
  activeTracker = tracker;
}

/**
 * Create a token annotation function for one tool, inspired by
 * [obug](https://github.com/sxzz/obug): the namespace, tool name and phase
 * are fixed once, calls only say what happened to which token.
 *
 * The returned function is inert while `sync()` runs without `debug: true`,
 * and annotations where the token state did not change are dropped, so tools
 * can call it unconditionally at every step.
 *
 * @example
 *
 * ```ts
 * // packages/figma/src/debug.ts
 * import { createTokenDebug } from '@theemo/sync';
 *
 * export const debugToken = createTokenDebug('figma:reader', {
 *   tool: 'Figma Reader',
 *   phase: 'read'
 * });
 *
 * // anywhere in the tool:
 * debugToken({
 *   name: token.name,
 *   step: 'transform', // recorded as `figma:reader:transform`
 *   stepLabel: 'Transform tokens',
 *   label: `Value read from ${source}`,
 *   after: token,
 *   hooks: [{ hook: 'config.getValueFromText', origin: 'user', returns: value }]
 * });
 * ```
 *
 * @param namespace step id prefix, by convention `<tool>:<role>` like
 * `figma:reader`; a call with `step: 'transform'` records the step as
 * `figma:reader:transform`, a call without step uses the namespace as the
 * step id
 * @param config the tool display name and pipeline phase for all its steps
 * @returns the bound token annotation function, with `.namespace`
 */
export function createTokenDebug(namespace: string, config: TokenDebugOptions): DebugToken {
  const debug = (input: TokenDebugInput): void => {
    const annotation: DebugTokenOptions = {
      ...input,
      owner: config.tool,
      phase: config.phase,
      step: input.step === undefined ? namespace : `${namespace}:${input.step}`
    };

    activeTracker?.trackToken(annotation);
  };

  return Object.assign(debug, { namespace });
}

/**
 * Whether a recorded sync run is currently executing. The CLI uses this to
 * let a config triggered re-run wait for a UI triggered one, instead of
 * colliding with it.
 *
 * @returns `true` while a debug run is in progress
 */
export function debugBusy(): boolean {
  return activeTracker?.isBusy() === true;
}

/**
 * Attach (or clear) the config reload error the debug UI shows as a banner.
 * For the CLI, called when a watched config file fails to load; a no-op
 * outside a debug session.
 *
 * @param message error text, `undefined` to clear
 */
export function debugConfigError(message?: string): void {
  activeTracker?.setConfigError(message);
}
