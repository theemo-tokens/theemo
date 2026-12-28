import type { ShadowToken, Token } from '../token';

/**
 * Checks whether the token is a shadow
 *
 * @param token the token
 * @returns `true` if the token is a shadow or `false` if not
 */
export function isShadow(token: Token): token is ShadowToken {
  return token.$type === 'shadow';
}
