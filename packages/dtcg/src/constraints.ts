import type { ConstrainedValue, Constraints, TokenType } from '@theemo/tokens';

import type { DtcgModifierContext } from './config';

/**
 * Modifier name for theemo scope constraints. The DTCG resolver has no scope
 * concept, a `scope` modifier carries them instead.
 */
export const SCOPE_MODIFIER = 'scope';

/**
 * Context names which describe a color scheme, regardless of the modifier name.
 */
const COLOR_SCHEME_CONTEXTS = new Set(['light', 'dark']);

/**
 * Context names which describe a color contrast, regardless of the modifier
 * name.
 */
const COLOR_CONTRAST_CONTEXTS = new Set(['less', 'more']);

/**
 * Context names which describe motion, regardless of the modifier name.
 */
const MOTION_CONTEXTS = new Set(['no-preference', 'reduce']);

/**
 * Default implementation for {@link DtcgReaderConfig.getConstraints | `getConstraints()`}.
 *
 * Contexts of the `scope` modifier map onto theemo scope constraints.
 * Otherwise modifier contexts are interpreted the way Figma exports variable
 * collections with modes: known theme contexts (`light`/`dark`, `less`/`more`,
 * `reduce`/`no-preference`) map onto theemo's built-in features, everything
 * else maps the modifier name onto a feature with the context as its value.
 *
 * @param modifier the modifier name
 * @param context the context name
 * @returns the constraints for the given modifier context
 */
export function defaultGetConstraints(modifier: string, context: string): Constraints {
  if (modifier === SCOPE_MODIFIER) {
    return { scope: context };
  }

  const normalized = context.toLowerCase();

  if (COLOR_SCHEME_CONTEXTS.has(normalized)) {
    return { features: { 'color-scheme': normalized } };
  }

  if (COLOR_CONTRAST_CONTEXTS.has(normalized)) {
    return { features: { 'color-contrast': normalized } };
  }

  if (MOTION_CONTEXTS.has(normalized)) {
    return { features: { motion: normalized } };
  }

  return { features: { [modifier]: context } };
}

/**
 * Default implementation for {@link DtcgWriterConfig.getModifier | `getModifier()`}.
 *
 * A value constrained by scope (without features) is written to the `scope`
 * modifier, using the scope as the context. A constrained value with exactly
 * one feature (having a string value) is written to the modifier named after
 * the feature, using the feature value as the context. Values combining a
 * scope with features, or multiple features, have no modifier equivalent,
 * customize {@link DtcgWriterConfig.getModifier | `getModifier()`} to map them.
 *
 * @param constraint the constrained value
 * @returns modifier and context, or `undefined` when the value cannot be
 *   expressed as a modifier context
 */
export function defaultGetModifier(
  constraint: ConstrainedValue<TokenType>
): DtcgModifierContext | undefined {
  const { features, scope } = constraint;
  const keys = features ? Object.keys(features) : [];

  if (scope) {
    if (keys.length > 0) {
      return void 0;
    }

    return { modifier: SCOPE_MODIFIER, context: scope };
  }

  if (!features || keys.length !== 1) {
    return void 0;
  }

  const value = features[keys[0]];

  if (typeof value !== 'string') {
    return void 0;
  }

  return { modifier: keys[0], context: value };
}
