import { isContextualValue } from '../filters/context.js';

import type { Contexts } from '../filters/context.js';
import type { PlatformConfig } from 'style-dictionary';
import type { Transform, TransformedToken } from 'style-dictionary/types';

/**
 * Copies the platform's `contexts` declaration onto the token attributes, so
 * filters like `isContextualByPlatform()` can match against them. Returns an
 * empty object when the platform declares no contexts.
 *
 * @param _token the token in question, not needed
 * @param config platform config with an optional `contexts` declaration
 * @returns attributes object containing the copied `contexts`
 */
export function copyAttributeContexts(
  _token: TransformedToken,
  config: PlatformConfig & { contexts?: Contexts }
): object {
  if (config.contexts) {
    return {
      contexts: config.contexts
    };
  }

  return {};
}

/**
 * Copies contexts from platform to the token, so they are available for filtering
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { attributeContextsTransform } from '@theemo/style-dictionary';
 *
 * StyleDictionary.registerTransform(attributeContextsTransform);
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   platforms: {
 *     css: {
 *       transforms: ['attribute/contexts']
 *     }
 *   }
 * };
 * ```
 *
 * @see {@link dtcgInterpreter | `preprocessor: theemo/dtcg/interpreter`}
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link theemoTransformGroup | `transformGroup: theemo` }
 * @see {@link https://styledictionary.com/reference/hooks/transforms/ | Style Dictionary: Transforms}
 */
export const attributeContextsTransform: Transform = {
  name: 'attribute/contexts',
  type: 'attribute',
  filter: (token) => isContextualValue((token as { value: unknown }).value),
  // @ts-expect-error for backwards compatibility
  matcher: (token: TransformedToken) => isContextualValue((token as { value: unknown }).value),
  transformer: copyAttributeContexts,
  transform: copyAttributeContexts
};
