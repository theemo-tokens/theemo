import { THEEMO_EXTENSION } from '@theemo/tokens';

import type { TokenNormalized } from '@terrazzo/parser';

/**
 * @see https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Values_and_Units/CSS_data_types
 */
const CSS_PROPERTY_TYPES = new Set(['color', 'number', 'dimension', 'duration']);

// terrazzo resolves $value eagerly, the authored shape lives on originalValue
const authoredValueOf = (token: TokenNormalized): unknown => {
  const original = token.originalValue as { $value?: unknown } | undefined;

  return original?.$value ?? token.$value;
};

const hasReference = (value: unknown): boolean => {
  if (typeof value === 'string') {
    return /\{[^{}]+\}/u.test(value);
  }

  if (Array.isArray(value)) {
    return value.some((element) => hasReference(element));
  }

  if (value && typeof value === 'object') {
    return Object.values(value).some((element) => hasReference(element));
  }

  return false;
};

/**
 * Context constraints: modifier names mapped onto one or more accepted
 * context values. Same vocabulary as `@theemo/style-dictionary`'s context
 * filters, applied to DTCG resolver modifiers instead of theemo constraints.
 */
export type Contexts = Record<string, string | string[]>;

/** A resolved permutation, what `options.permutation` carries. */
export type Permutation = Record<string, string>;

/** One authored value of a token within a set of modifier contexts. */
export interface ContextualEntry {
  value: unknown;
  transforms?: Record<string, number>;
  contexts?: Record<string, string>;
}

export interface TerrazzoTransformOptions {
  tokensSet?: Record<string, TokenNormalized>;
  // method syntax on purpose: bivariant parameters keep this compatible with
  // @terrazzo/token-tools' IDGenerator without importing its types
  transformAlias?(token: TokenNormalized, subValue?: unknown): string;
  permutation?: Permutation;
  color?: { legacyHex?: boolean };
}

// the annotations the theemoInterpreter plugin computed, keyed by token id:
// apply() may hand out the same token objects or wrappers, ids are stable
const annotations = new Map<string, ContextualEntry[]>();

export function annotate(id: string, entries: ContextualEntry[]): void {
  annotations.set(id, entries);
}

export function clearAnnotations(): void {
  annotations.clear();
}

export function entriesOf(id: string): ContextualEntry[] | undefined {
  return annotations.get(id);
}

/**
 * Checks whether a token value is an array of context entries, the same shape
 * `@theemo/style-dictionary`'s filters operate on.
 */
export function isContextualValue(value: unknown): boolean {
  return (
    (typeof value === 'object' && value !== null && Object.hasOwn(value, 'contexts')) ||
    (Array.isArray(value) &&
      value.length > 0 &&
      value.every((element) => isContextualValue(element)))
  );
}

/** Checks whether the interpreter annotated the token with contexts. */
export function isContextualToken(token: TokenNormalized): boolean {
  const entries = entriesOf(token.id);

  return entries !== undefined && entries.length > 0;
}

/** Checks whether the interpreter did not annotate the token. */
export function isNoContextualToken(token: TokenNormalized): boolean {
  return !isContextualToken(token);
}

function entryMatches(entry: ContextualEntry, contexts: Contexts): boolean {
  return Object.entries(contexts).every(([modifier, val]) => {
    const context = entry.contexts?.[modifier];

    return (
      context !== undefined &&
      (Array.isArray(val) ? val : [val]).some((value) => context.includes(value))
    );
  });
}

/**
 * Checks whether an annotated entry of the token matches the given modifier
 * contexts.
 */
export function matchesContexts(token: TokenNormalized, contexts: Contexts): boolean {
  return (entriesOf(token.id) ?? []).some((entry) => entryMatches(entry, contexts));
}

/**
 * Checks whether the token carries an entry that applies under the given
 * permutation, the terrazzo counterpart of `isContextualByPlatform`.
 *
 * Keys the permutation does not declare never match, so a permutation that
 * only says `{ density: "compact" }` selects density tokens, not
 * color-scheme ones.
 */
export function isContextualByPermutation(
  token: TokenNormalized,
  permutation: Permutation
): boolean {
  return (entriesOf(token.id) ?? []).some(
    (entry) =>
      entry.contexts !== undefined &&
      Object.keys(entry.contexts).length > 0 &&
      Object.entries(entry.contexts).every(
        ([modifier, context]) => permutation[modifier] === context
      )
  );
}

/**
 * Finds the context entry matching the given contexts, the counterpart of
 * `findContextValue` in `@theemo/style-dictionary`.
 *
 * @param value an entry, or array of contextual entries
 * @param contexts the modifier contexts for lookup
 * @returns the matched entry or nothing
 */
export function findContextValue(
  value: ContextualEntry[] | ContextualEntry,
  contexts: Contexts
): ContextualEntry | undefined {
  if (Array.isArray(value)) {
    return value.find((element) => entryMatches(element, contexts));
  }

  return entryMatches(value, contexts) ? value : void 0;
}

/**
 * Checks whether a token can be formatted into a CSS `@property`. Sibling of
 * `isCSSProperty` in `@theemo/style-dictionary`, applied to annotated
 * terrazzo tokens.
 */
export function isCSSProperty(token: TokenNormalized): boolean {
  const authored = authoredValueOf(token);
  const theemo = token.$extensions?.[THEEMO_EXTENSION] as
    | { transforms?: Record<string, number> }
    | undefined;

  return (
    !hasReference(authored) &&
    theemo?.transforms === undefined &&
    !isContextualToken(token) &&
    CSS_PROPERTY_TYPES.has(token.$type)
  );
}

/** Checks whether a token can NOT be formatted into a CSS `@property`. */
export function isNoCSSProperty(token: TokenNormalized): boolean {
  return !isCSSProperty(token);
}
