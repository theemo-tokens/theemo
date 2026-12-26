import { isComputedValue } from '@theemo/tokens';

import { findContextValue, isContextualValue } from '../filters/context.js';

import type { Contexts } from '../filters/context.js';
import type { PlatformConfig, TransformedToken } from 'style-dictionary';
import type { Transform } from 'style-dictionary/types';

/**
 * Resolves a contextual token value to the value matching the platform
 * contexts.
 *
 * Works on the contextual values written by the `dtcgInterpreter`
 * preprocessor, selecting the entry whose `contexts` tags match the platform's
 * `contexts` declaration. Unmatched values are returned untouched.
 *
 * @see {@link dtcgInterpreter | Interpreting tokens with contexts}
 * @see {@link findContextValue}
 * @param token the token in question
 * @param config platform config, its `contexts` declaration selects the entry
 * @returns the matched entry value, or the untouched value when nothing matches
 */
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
 * Contextual sibling of `value/resolve-constraint`, for the contextual values
 * written by the `dtcgInterpreter` preprocessor.
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { valueResolveContextTransform } from '@theemo/style-dictionary';
 *
 * StyleDictionary.registerTransform(valueResolveContextTransform);
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   platforms: {
 *     css: {
 *       contexts: {
 *         density: 'compact'
 *       },
 *       transforms: ['value/resolve-context']
 *     }
 *   }
 * };
 * ```
 *
 * @example
 *
 * Turning this:
 *
 * ```json [token]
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
 * ```json [token]
 * {
 *   "$value": 0.8,
 *   "$type": "number"
 * }
 * ```
 *
 * @see {@link dtcgInterpreter | `preprocessor: theemo/dtcg/interpreter`}
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link theemoTransformGroup | `transformGroup: theemo` }
 * @see {@link https://styledictionary.com/reference/hooks/transforms/ | Style Dictionary: Transforms}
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
