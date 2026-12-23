import type { DimensionToken, Token } from '../token';

/**
 * Checks whether the token is a dimension
 *
 * @param token the token
 * @returns `true` if the token is a dimension or `false` if not
 */
export function isDimension(token: Token): token is DimensionToken {
  return token.$type === 'dimension';
}
