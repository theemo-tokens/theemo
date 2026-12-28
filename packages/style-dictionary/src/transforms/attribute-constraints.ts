import { isConstrainedValue } from '@theemo/tokens';
import type { Constraints, TokenType, TokenValue } from '@theemo/tokens';

import type { PlatformConfig, TransformedToken } from 'style-dictionary';
import type { Transform } from 'style-dictionary/types';

/**
 * Copies the platform's `constraints` declaration onto the token attributes, so
 * filters like `isConstrainedByPlatform()` can match against them. Returns an
 * empty object when the platform declares no constraints.
 *
 * @param _token the token in question, not needed
 * @param config platform config with an optional `constraints` declaration
 * @returns attributes object containing the copied `constraints`
 */
export function copyAttributeConstraints(
  _token: TransformedToken,
  config: PlatformConfig & { constraints?: Constraints }
): object {
  if (config.constraints) {
    return {
      constraints: config.constraints
    };
  }

  return {};
}

/**
 * Copies constraints from platform to the token, so they are available for filtering
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { attributeConstraintsTransform } from '@theemo/style-dictionary';
 *
 * StyleDictionary.registerTransform(attributeConstraintsTransform);
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   platforms: {
 *     css: {
 *       transforms: ['attribute/constraints']
 *     }
 *   }
 * };
 * ```
 *
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link theemoTransformGroup | `transformGroup: theemo` }
 * @see {@link https://styledictionary.com/reference/hooks/transforms/ | Style Dictionary: Transforms}
 */
export const attributeConstraintsTransform: Transform = {
  name: 'attribute/constraints',
  type: 'attribute',
  filter: (token) => isConstrainedValue(token.$value as TokenValue<TokenType>),
  // @ts-expect-error for backwards compatibility
  matcher: (token: TransformedToken) => isConstrainedValue(token.$value as TokenValue<TokenType>),
  transformer: copyAttributeConstraints,
  transform: copyAttributeConstraints
};
