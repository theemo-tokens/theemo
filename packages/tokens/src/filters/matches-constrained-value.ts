import { isConstrainedValue } from './is-constrained-value';

import type {
  ConstrainedValueSingular,
  Constraints,
  FeatureConstraints,
  Features,
  Scope,
  ScopeConstraint
} from '../constraints';
import type { TokenValue, TokenType } from '../token';

function usesFeatureConstraints(constraints: Constraints): constraints is FeatureConstraints {
  return constraints.features !== undefined;
}

function usesScopeConstraint(constraints: Constraints): constraints is ScopeConstraint {
  return constraints.scope !== undefined;
}

function matchesFeatures<T extends TokenType>(
  value: ConstrainedValueSingular<T>,
  features: Features
): boolean {
  return Object.entries(features).every(
    ([name, val]) =>
      value.features !== undefined &&
      (Array.isArray(val) ? val : [val]).some((v) => value.features?.[name]?.includes(v))
  );
}

function matchesScope<T extends TokenType>(value: ConstrainedValueSingular<T>, scope: Scope) {
  return Boolean(value.scope && value.scope === scope);
}

/**
 * Checks whether a token value matches the given constraint
 *
 * @param value the token value
 * @param constraints the constraint
 * @returns `true` if the constraint matches or `false` if not
 */
export function matchesConstrainedValue<T extends TokenType>(
  value: TokenValue<T>,
  constraints: Constraints
): boolean {
  if (Array.isArray(value)) {
    return value.some((val) => matchesConstrainedValue(val as TokenValue<T>, constraints));
  }

  if (!isConstrainedValue(value) || Array.isArray(value)) {
    return false;
  }

  let matching = false;

  if (usesFeatureConstraints(constraints)) {
    matching ||= matchesFeatures(value, constraints.features);
  }

  if (usesScopeConstraint(constraints)) {
    matching ||= matchesScope(value, constraints.scope);
  }

  return matching;
}
