import type { ConstrainedValue, Constraints, TokenType } from '@theemo/tokens';

import type { DtcgModifierContext } from './config';

/**
 * The extensions key theemo uses to store data inside `$extensions` of a DTCG
 * token. Reverse domain name notation, as recommended by the spec.
 *
 * @see [Extensions](https://www.designtokens.org/tr/2025.10/format/#extensions)
 */
export const THEEMO_EXTENSIONS_KEY = 'io.theemo';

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
 * Interprets modifier contexts the way Figma exports variable collections
 * with modes: known theme contexts (`light`/`dark`, `less`/`more`,
 * `reduce`/`no-preference`) map onto theemo's built-in features, everything
 * else maps the modifier name onto a feature with the context as its value.
 *
 * @param modifier the modifier name
 * @param context the context name
 * @returns the constraints for the given modifier context
 */
export function defaultGetConstraints(modifier: string, context: string): Constraints {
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
 * A constrained value with exactly one feature (having a string value) is
 * written to the modifier named after the feature, using the feature value as
 * the context. Values constrained by scope, or by multiple features, are kept
 * in `$extensions["io.theemo"].constraints`.
 *
 * @param constraint the constrained value
 * @returns modifier and context, or `undefined` for the extension fallback
 */
export function defaultGetModifier(
  constraint: ConstrainedValue<TokenType>
): DtcgModifierContext | undefined {
  const { features, scope } = constraint;

  if (scope || !features) {
    return void 0;
  }

  const keys = Object.keys(features);

  if (keys.length !== 1) {
    return void 0;
  }

  const value = features[keys[0]];

  if (typeof value !== 'string') {
    return void 0;
  }

  return { modifier: keys[0], context: value };
}
