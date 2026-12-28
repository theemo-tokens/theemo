import { matchesConstrainedValue, THEEMO_EXTENSION } from '@theemo/tokens';
import type { Constraints, TokenType, TokenValue } from '@theemo/tokens';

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

export const transformsOf = (token: TokenNormalized): Record<string, number> | undefined => {
  const theemo = token.$extensions?.[THEEMO_EXTENSION] as
    | { transforms?: Record<string, number> }
    | undefined;

  return theemo?.transforms;
};

/** A resolved permutation, what `options.permutation` carries. */
export type Permutation = Record<string, string>;

/** One authored value of a token, constrained by features. */
export interface ConstrainedValue {
  value: unknown;
  transforms?: Record<string, number>;
  features?: Record<string, string>;
}

export interface TerrazzoTransformOptions {
  tokensSet?: Record<string, TokenNormalized>;
  // method syntax on purpose: bivariant parameters keep this compatible with
  // @terrazzo/token-tools' IDGenerator without importing its types
  transformAlias?(token: TokenNormalized, subValue?: unknown): string;
  permutation?: Permutation;
  color?: { legacyHex?: boolean };
}

// the annotations the theemoTokenInterpreter plugin computed, keyed by token id:
// apply() may hand out the same token objects or wrappers, ids are stable
const annotations = new Map<string, ConstrainedValue[]>();

export function annotate(id: string, entries: ConstrainedValue[]): void {
  annotations.set(id, entries);
}

export function clearAnnotations(): void {
  annotations.clear();
}

export function entriesOf(id: string): ConstrainedValue[] | undefined {
  return annotations.get(id);
}

/**
 * Checks whether a token carries constrained entries.
 */
export function isConstrainedToken(token: TokenNormalized): boolean {
  const entries = entriesOf(token.id);

  return entries !== undefined && entries.length > 0;
}

/** Checks whether a token carries no constrained entries. */
export function isNoConstrainedToken(token: TokenNormalized): boolean {
  return !isConstrainedToken(token);
}

/**
 * Checks whether an annotated entry of the token matches the given
 * constraints.
 */
export function matchesConstraints(token: TokenNormalized, constraints: Constraints): boolean {
  return (entriesOf(token.id) ?? []).some((entry) =>
    matchesConstrainedValue(entry as TokenValue<TokenType>, constraints)
  );
}

/** Checks whether a token contains a transform. */
export function isComputedToken(token: TokenNormalized): boolean {
  return (
    transformsOf(token) !== undefined ||
    (entriesOf(token.id) ?? []).some((entry) => entry.transforms !== undefined)
  );
}

/** Checks whether a token contains NO transforms. */
export function isNoComputedToken(token: TokenNormalized): boolean {
  return !isComputedToken(token);
}

/** Check whether a token references another token. */
export function isReferenceToken(token: TokenNormalized): boolean {
  return hasReference(authoredValueOf(token));
}

/** Check whether a token has NO reference to another token. */
export function isNoReferenceToken(token: TokenNormalized): boolean {
  return !isReferenceToken(token);
}

/**
 * Checks whether a token can be formatted into a CSS `@property`.
 */
export function isCSSProperty(token: TokenNormalized): boolean {
  return (
    !hasReference(authoredValueOf(token)) &&
    transformsOf(token) === undefined &&
    !isConstrainedToken(token) &&
    CSS_PROPERTY_TYPES.has(token.$type)
  );
}

/** Checks whether a token can NOT be formatted into a CSS `@property`. */
export function isNoCSSProperty(token: TokenNormalized): boolean {
  return !isCSSProperty(token);
}
