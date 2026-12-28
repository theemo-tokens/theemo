import type { FontFamilyToken, Token } from '../token';

/**
 * Checks whether the token is a font family
 *
 * @param token the token
 * @returns `true` if the token is a font family or `false` it not
 */
export function isFontFamily(token: Token): token is FontFamilyToken {
  return token.$type === 'fontFamily';
}
