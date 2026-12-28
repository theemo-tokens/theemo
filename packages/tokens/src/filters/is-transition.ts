import type { TransitionToken, Token } from '../token';

/**
 * Checks whether the token is a transition
 *
 * @param token the token
 * @returns `true` if the token is a transition or `false` if not
 */
export function isTransition(token: Token): token is TransitionToken {
  return token.$type === 'transition';
}
