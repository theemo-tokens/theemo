import { matchesConstrainedValue } from './filters/matches-constrained-value';

import type { TokenType, ValueFor } from './token';
import type { TransformFor } from './transforms';

/** Scope constraint */
export type Scope = string;
/**
 * Feature constraint
 *
 * > Features provide a customization option for the user experience.
 */
export type Features = Record<string, string | string[]>;

/**
 * Value constrained by features
 */
export type FeatureConstraints = {
  features: Features;
};

/**
 * Value constraint by scopes
 */
export type ScopeConstraint = {
  scope: Scope;
};

export type Constraints = Partial<FeatureConstraints & ScopeConstraint>;

export type StructuredValue<T extends TokenType> = {
  value: ValueFor<T>;
};

/**
 * Computed value
 *
 * @see [Computed Values](https://theemo.io/design-tokens/internals#formulae-for-computed-tokens)
 */
export type ComputedValue<T extends TokenType> = StructuredValue<T> & {
  transforms: TransformFor<T>;
};

export type ConstrainedValueSingular<T extends TokenType> = StructuredValue<T> & Constraints;

export type ConstrainedValue<T extends TokenType> =
  | ConstrainedValueSingular<T>
  | ConstrainedValueSingular<T>[];

/**
 * Finds the value matching the provided constraints
 *
 * @param value the Token value
 * @param constraints the constraints for lookup
 * @returns the matched token value or nothing
 */
export function findConstrainedValue<T extends TokenType>(
  value: ConstrainedValue<T>,
  constraints: Constraints
): ConstrainedValue<TokenType> | undefined {
  if (Array.isArray(value)) {
    return value.find((val) => matchesConstrainedValue(val, constraints));
  }

  if (matchesConstrainedValue(value, constraints)) {
    return value;
  }

  return void 0;
}
