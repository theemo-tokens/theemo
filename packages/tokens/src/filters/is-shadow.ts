import type { Token } from '../token';

/**
 * Checks whether the token is a shadow
 *
 * @param token the token
 * @returns `true` if the token is a shadow or `false` if not
 */
export function isShadow(token: Token): boolean {
  return token.$type === 'shadow';
}
