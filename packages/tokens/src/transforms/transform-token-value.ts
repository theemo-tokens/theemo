import { isColor } from '../filters/is-color';
import { isComputedValue } from '../filters/is-computed-value';
import { transformColorValue } from './transform-color-value';

import type { Token } from '../token';

/**
 * Applies transformations to the token value
 *
 * @param token Token
 * @returns the token with the transforms applied
 */
export function transformTokenValue(token: Token): Token {
  if (isColor(token) && token.$value && isComputedValue(token.$value)) {
    const value = token.$value;

    token.$value = Array.isArray(value)
      ? value.map((computed) => ({ value: transformColorValue(computed) }))
      : transformColorValue(value);
  }

  return token;
}
