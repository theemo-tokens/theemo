import { isContextualValue } from '../filters/context.js';

import type { Contexts } from '../filters/context.js';
import type { PlatformConfig } from 'style-dictionary';
import type { Transform, TransformedToken } from 'style-dictionary/types';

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
 * Copies contexts from the platform to the token attributes, so
 * `isContextualByPlatform()` can filter for them.
 *
 * Contextual sibling of `attribute/constraints`, reading the platform
 * `contexts: { [modifier]: context }` declaration instead of theemo
 * `constraints`.
 *
 * @see isContextualByPlatform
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
