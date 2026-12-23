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
    token.$value = transformColorValue(token.$value);
  }

  return token;
}
