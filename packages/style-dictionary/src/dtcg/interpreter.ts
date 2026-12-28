import { THEEMO_EXTENSION } from '@theemo/tokens';

import type { PreprocessedTokens } from 'style-dictionary';
import type { Preprocessor } from 'style-dictionary/types';

function walkTokens(node: unknown, visit: (token: Record<string, unknown>) => void): void {
  if (!node || typeof node !== 'object') {
    return;
  }

  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$') || !value || typeof value !== 'object') {
      continue;
    }

    if ('$value' in value) {
      visit(value as Record<string, unknown>);
    } else {
      walkTokens(value, visit);
    }
  }
}

/**
 * Preprocessor hook registered as `theemo/token-interpreter`.
 *
 * DTCG stores transforms in `$extensions` for plain values, while the
 * constrained model carries them on the value itself as
 * `{ value, transforms }`, the shape `color/transforms` consumes. This
 * preprocessor performs that reshaping for every token, including tokens that
 * come from sources outside the resolver document. The modifier folding itself
 * happens while {@link dtcgParser | `theemo/dtcg/parser`} parses the
 * document.
 *
 * @example
 *
 * Wired up in your style dictionary config:
 *
 * ```js [config.js]
 * import { dtcgResolver } from '@theemo/style-dictionary';
 *
 * export default {
 *   source: dtcgResolver('dtcg/super-theemo.resolver.json'),
 *   parsers: ['theemo/dtcg/parser'],
 *   preprocessors: ['theemo/token-interpreter', 'theemo/token']
 * };
 * ```
 *
 * @see {@link dtcgResolver}
 * @see {@link dtcgParser}
 * @see {@link https://styledictionary.com/reference/hooks/preprocessors/ | Style Dictionary: Preprocessor}
 * @see {@link https://theemo.io/design-tokens/internals#constrained-values | Constrained values}
 */
export const theemoTokenInterpreter: Preprocessor = {
  name: 'theemo/token-interpreter',
  preprocessor: (dictionary: PreprocessedTokens) => {
    walkTokens(dictionary, (token) => {
      const raw = token.$value;
      const extensions = token.$extensions as Record<string, unknown> | undefined;
      const theemo = extensions?.[THEEMO_EXTENSION] as
        | { transforms?: Record<string, number> }
        | undefined;

      // already computed values and constrained entry arrays keep their shape
      const computed =
        !!raw && typeof raw === 'object' && !Array.isArray(raw) && 'transforms' in raw;

      if (theemo?.transforms && !Array.isArray(raw) && !computed) {
        token.$value = { value: raw, transforms: theemo.transforms };
      }
    });

    return dictionary;
  }
};
