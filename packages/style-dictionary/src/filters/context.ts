import type { TokenType, TokenValue } from '@theemo/tokens';

import type { TransformedToken } from 'style-dictionary';

/**
 * Context constraints of the DTCG resolver domain: modifier names mapped onto
 * one or more accepted context values.
 */
export type Contexts = Record<string, string | string[]>;

/**
 * A contextual value entry as written by the `dtcgInterpreter` preprocessor:
 * a raw value with the modifier contexts it belongs to, plus optional color
 * transforms.
 *
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @see {@link findContextValue}
 */
export interface ContextualEntry {
  /** the value authored for these contexts, references may still be pending */
  value?: unknown;
  /** color transforms applied to the value, keyed by name */
  transforms?: Record<string, number>;
  /** modifier name to context name, tags the entry for filtering */
  contexts?: Record<string, string>;
}

/**
 * Checks whether a token value carries modifier contexts.
 *
 * Contextual values are produced by the `dtcgInterpreter` preprocessor, it
 * turns the modifier contexts of a DTCG resolver document into entries (or
 * arrays of entries) tagged with a `contexts` object:
 *
 * ```json [tokens.json]
 * {
 *   "$value": [
 *     {
 *       "value": "#12544a",
 *       "contexts": {
 *         "color-scheme": "light"
 *       }
 *     },
 *     {
 *       "value": "#80e5d6",
 *       "contexts": {
 *         "color-scheme": "dark"
 *       }
 *     }
 *   ]
 * }
 * ```
 *
 * @see [Resolver module contexts](https://www.designtokens.org/tr/2025.10/resolver/#modifiers)
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @param value the token value
 * @returns `true` if contexts are present or `false` if not
 */
export function isContextualValue(value: unknown): boolean {
  return (
    // check for an object
    (typeof value === 'object' && value !== null && Object.hasOwn(value, 'contexts')) ||
    // or a non-empty array of contextual entries
    (Array.isArray(value) &&
      value.length > 0 &&
      value.every((element) => isContextualValue(element)))
  );
}

function matchesContextsEntry(entry: ContextualEntry, contexts: Contexts): boolean {
  return Object.entries(contexts).every(
    ([modifier, val]) =>
      entry.contexts?.[modifier] !== undefined &&
      (Array.isArray(val) ? val : [val]).some((value) =>
        entry.contexts?.[modifier]?.includes(value)
      )
  );
}

/**
 * Checks whether a token value matches the given modifier contexts.
 *
 * Works on the contextual values written by the `dtcgInterpreter`
 * preprocessor, on a single entry or on any entry of an array.
 *
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @see {@link isContextualValue | The contextual value shape}
 * @param value the token value
 * @param contexts the contexts for lookup
 * @returns `true` if any entry matches, otherwise `false`
 */
export function matchesContextsValue(value: unknown, contexts: Contexts): boolean {
  if (Array.isArray(value)) {
    return value.some((element) => matchesContextsValue(element, contexts));
  }

  if (!isContextualValue(value)) {
    return false;
  }

  return matchesContextsEntry(value as ContextualEntry, contexts);
}

/**
 * Finds the entry matching the provided modifier contexts.
 *
 * Works on the contextual values written by the `dtcgInterpreter`
 * preprocessor, this is how the build picks the one entry for a given output.
 *
 * @example
 *
 * ```js
 * import { findContextValue } from '@theemo/style-dictionary';
 *
 * const entry = findContextValue(token.value, { 'color-scheme': 'dark' });
 * // -> { value: '#80e5d6', contexts: { 'color-scheme': 'dark' } }
 * ```
 *
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @see {@link valueResolveContextTransform | The transform resolving a token to one context}
 * @param value the token value
 * @param contexts the contexts for lookup
 * @returns the matched entry or nothing
 */
export function findContextValue(
  value: unknown,
  contexts: Contexts
): (ContextualEntry & { value: unknown }) | undefined {
  if (Array.isArray(value)) {
    return value.find((element) => matchesContextsValue(element, contexts)) as
      | (ContextualEntry & { value: unknown })
      | undefined;
  }

  if (matchesContextsValue(value, contexts)) {
    return value as ContextualEntry & { value: unknown };
  }

  return void 0;
}

/**
 * Matches the token against modifier contexts.
 *
 * Contextual sibling of `matchesConstraints`, reading the `contexts` entries
 * written by the `dtcgInterpreter` preprocessor instead of theemo `features`
 * constraints.
 *
 * @example
 *
 * Usage:
 *
 * ```js
 * import { matchesContexts } from '@theemo/style-dictionary';
 *
 * matchesContexts(token, { 'color-scheme': ['light', 'dark'] });
 * ```
 *
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @param token the token in question
 * @param contexts the modifier contexts to check against
 * @returns `true` when the token matches, otherwise `false`
 */
export function matchesContexts(token: TransformedToken, contexts: Contexts): boolean {
  return matchesContextsValue(token.original.value as TokenValue<TokenType>, contexts);
}

/**
 * Checks whether a token has modifier contexts.
 *
 * A contextual token, as written by the `dtcgInterpreter` preprocessor:
 *
 * ```json [tokens.json]
 * {
 *   "$value": [
 *     {
 *       "value": "#12544a",
 *       "contexts": {
 *         "color-scheme": "light"
 *       }
 *     },
 *     {
 *       "value": "#80e5d6",
 *       "contexts": {
 *         "color-scheme": "dark"
 *       }
 *     }
 *   ],
 *   "$type": "color"
 * }
 * ```
 *
 * :::
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { isContextualToken } from '@theemo/style-dictionary';
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   platforms: {
 *     css: {
 *       files: [
 *         {
 *           format: 'css/variables',
 *           destination: 'contextual-tokens.css',
 *           filter: isContextualToken
 *         }
 *       ]
 *     }
 *   }
 * };
 * ```
 *
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @param token the token in question
 * @returns `true` when the token is contextual, otherwise `false`
 */
export function isContextualToken(token: TransformedToken): boolean {
  return isContextualValue(token.value as TokenValue<TokenType>);
}

/**
 * Checks whether a token has NO modifier contexts.
 *
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @see {@link isContextualToken}
 * @param token the token in question
 * @returns `true` when the token is not contextual, otherwise `false`
 */
export function isNoContextualToken(token: TransformedToken): boolean {
  return !isContextualToken(token);
}

/**
 * Matches the token against the modifier contexts given for the platform.
 *
 * When `attribute/contexts` copied the platform `contexts` declaration to the
 * token, this filter selects the tokens varied within those contexts, as
 * written by the `dtcgInterpreter` preprocessor.
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { isContextualByPlatform } from '@theemo/style-dictionary';
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   platforms: {
 *     css: {
 *       contexts: {
 *         'color-scheme': 'dark'
 *       },
 *       transforms: ['attribute/contexts'],
 *       files: [
 *         {
 *           format: 'css/variables',
 *           destination: 'dark-tokens.css',
 *           filter: isContextualByPlatform
 *         }
 *       ]
 *     }
 *   }
 * };
 * ```
 *
 * @see {@link attributeContextsTransform | Transform: `attribute/contexts` - Copies the platform contexts onto the token}
 * @see {@link dtcgInterpreter | `theemo/dtcg/interpreter` - Interpreting tokens with contexts}
 * @param token the token in question
 * @returns `true` when the token matches platform contexts, otherwise `false`
 */
export function isContextualByPlatform(token: TransformedToken): boolean {
  const contexts = token.attributes?.contexts as Contexts | undefined;

  return Boolean(contexts && matchesContexts(token, contexts));
}
