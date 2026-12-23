import type { Token } from '../token';

/**
 * Checks whether the token is a stroke
 *
 * @param token the token
 * @returns `true`if the token is a stroke style or `false` if not
 */
export function isBorder(token: Token): boolean {
  return token.$type === 'border';
}
