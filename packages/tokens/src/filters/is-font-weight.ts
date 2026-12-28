import type { FontWeightToken, Token } from '../token';

/**
 * Checks whether the token is a font weight
 *
 * @param token the token
 * @returns `true` if the token is a font weight or `false` if not
 */
export function isFontWeight(token: Token): token is FontWeightToken {
  return token.$type === 'fontWeight';
}
