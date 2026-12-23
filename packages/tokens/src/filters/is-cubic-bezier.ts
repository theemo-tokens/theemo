import type { CubicBezierToken, Token } from '../token';

/**
 * Checks whether the token is a cubic bezier
 *
 * @param token the token
 * @returns `true` if the token is a cubic bezier or `false` if not
 */
export function isCubicBezier(token: Token): token is CubicBezierToken {
  return token.$type === 'cubicBezier';
}
