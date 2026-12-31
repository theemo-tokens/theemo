import { createTokenDebug } from '@theemo/sync';
import type { DebugToken } from '@theemo/sync';

import { DEFAULT_PARSER_CONFIG } from './defaults.js';

/** Whether a hook that ran is user configured or the built-in default. */
export type HookOrigin = 'user' | 'default';

/**
 * Token annotations for the Figma reader: records steps as
 * `figma:reader:<step>` under the "Figma Reader" tool group, read phase.
 */
export const debugToken: DebugToken = createTokenDebug('figma:reader', {
  tool: 'Figma Reader',
  phase: 'read'
});

/**
 * Properties of a token that carry heavy or circular source objects (the whole
 * Figma file hangs off `figma`), never sent to the debug UI.
 */
const OMITTED = new Set(['figma']);

/**
 * A debug-safe copy of a token for `debugToken()` calls: every property,
 * deep-copied so later in-place mutations (the Figma reader mutates tokens)
 * cannot retroactively change the `before` state.
 *
 * @param token the token as it currently stands
 * @returns a detached snapshot of its properties
 */
export function debugSnapshot(token: object): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(token)) {
    if (OMITTED.has(key)) {
      continue;
    }

    try {
      snapshot[key] = structuredClone(value);
    } catch {
      // class instances and other unclonable values are irrelevant here
    }
  }

  return snapshot;
}

/**
 * Whether a parser config function is the user's or the built-in default.
 *
 * @param name the {@link FigmaParserConfig} property
 * @param current the effective (merged) implementation in use
 * @returns `user` when it differs from the default, `default` otherwise
 */
export function getOriginFromHook(
  name: keyof typeof DEFAULT_PARSER_CONFIG,
  current: unknown
): HookOrigin {
  return current && current !== DEFAULT_PARSER_CONFIG[name] ? 'user' : 'default';
}
