import { isComputedValue } from '@theemo/tokens';

import { findContextValue, isContextualValue } from '../filters/context.js';

import type { Contexts } from '../filters/context.js';
import type { PlatformConfig, TransformedToken } from 'style-dictionary';
import type { Transform } from 'style-dictionary/types';

export function resolveValueContext(
  token: TransformedToken,
  config: PlatformConfig & { contexts?: Contexts } = {}
): unknown {
  const { value } = token as { value: unknown };

  if (Array.isArray(value) && value.length === 1) {
    return value[0] as unknown;
  }

  if (config.contexts) {
    const match = findContextValue(value, config.contexts);

    if (match) {
      if (isComputedValue(match as never)) {
        return match;
      }

      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore

      return match.value;
    }
  }

  return value;
}

/**
 * Resolves contextual token values (entries tagged with resolver `contexts`)
 * to the value of the platform contexts, making them processable by Style
 * Dictionary.
 *
 * Contextual sibling of `value/resolve-constraint`, for tokens interpreted by
 * the `theemo/dtcg/interpreter` preprocessor.
 *
 * @example
 *
 * Turning this:
 *
 * ```json
 * {
 *   "$value": [
 *     {
 *       "value": 1,
 *       "contexts": {
 *         "density": "comfortable"
 *       }
 *     },
 *     {
 *       "value": 0.8,
 *       "contexts": {
 *         "density": "compact"
 *       }
 *     }
 *   ],
 *   "$type": "number"
 * }
 * ```
 *
 * into (with `contexts: { density: "compact" }` on the platform):
 *
 * ```json
 * {
 *   "$value": 0.8,
 *   "$type": "number"
 * }
 * ```
 */
export const valueResolveContextTransform: Transform = {
  name: 'value/resolve-context',
  type: 'value',
  transitive: true,
  filter: (token) => isContextualValue((token as { value: unknown }).value),
  // @ts-expect-error for backwards compatibility
  matcher: (token: TransformedToken) => isContextualValue((token as { value: unknown }).value),
  transformer: resolveValueContext,
  transform: resolveValueContext
};
