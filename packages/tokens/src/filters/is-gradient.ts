import type { GradientToken, Token } from '../token';

/**
 * Checks whether the token is a gradient
 *
 * @param token the token
 * @returns `true` if the token is a gradient or `false` if not
 */
export function isGradient(token: Token): token is GradientToken {
  return token.$type === 'gradient';
}
