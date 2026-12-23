import { matchesConstrainedValue } from './filters/matches-constrained-value';

import type { TokenType, TokenValue, ValueFor } from './token';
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

export type ConstrainedValue<T extends TokenType> = StructuredValue<T> & Constraints;

/**
 * Finds the value matching the provided constraints
 *
 * @param value the Token value
 * @param constraints the constraints for lookup
 * @returns the matched token value or nothing
 */
export function findConstrainedValue<T extends TokenType>(
  value: TokenValue<T>,
  constraints: Constraints
): ConstrainedValue<TokenType> | undefined {
  if (Array.isArray(value)) {
    return value.find((val) => matchesConstrainedValue(val as TokenValue<T>, constraints)) as
      | ConstrainedValue<TokenType>
      | undefined;
  }

  if (matchesConstrainedValue(value, constraints)) {
    return value as ConstrainedValue<TokenType>;
  }

  return void 0;
}
