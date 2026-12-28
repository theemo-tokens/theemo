import type { TypographyToken, Token } from '../token';

/**
 * Checks whether the token is a typography
 *
 * @param token the token
 * @returns `true` if the token is a typography or `false` if not
 */
export function isTypography(token: Token): token is TypographyToken {
  return token.$type === 'typography';
}
