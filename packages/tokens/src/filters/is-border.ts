import type { BorderToken, Token } from '../token';

/**
 * Checks whether the token is a border
 *
 * @param token the token
 * @returns `true` if the token is a border or `false` if not
 */
export function isBorder(token: Token): token is BorderToken {
  return token.$type === 'border';
}
