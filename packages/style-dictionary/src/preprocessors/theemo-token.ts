import type { PreprocessedTokens } from 'style-dictionary';
import type { DesignToken, Preprocessor } from 'style-dictionary/types';

function copyDollarField(object: Record<string, PreprocessedTokens | DesignToken>) {
  for (const [key, value] of Object.entries(object)) {
    if (key.startsWith('$')) {
      object[key.slice(1)] = value;
    }

    if (typeof value === 'object') {
      copyDollarField(object[key]);
    }
  }
}

/**
 * Style Dictionary is parsing tokens according to the DTCG specification, for
 * which [token properties are prefixed with the `$`
 * sign](https://tr.designtokens.org/format/#additional-group-properties), eg.
 * `$value`.
 * Even in the parsed form, these persist as `TransformedToken.$value`. Other
 * token libraries in the ecosystem, however, work with `Token.value`.
 *
 * For ecosystem compatibility, the `theemo/token` preprocessor copies all
 * fields starting with `$` to a non-`$` field.
 *
 * It is registered by {@link registerTheemo | registerTheemo()} and required
 * by the hooks that read `token.value` (`value/resolve-constraint`,
 * `color/css/light-dark`).
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { theemoTokenPreprocessor } from '@theemo/style-dictionary';
 *
 * styleDictionary.registerPreprocessor(theemoTokenPreprocessor);
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   preprocessors: ['theemo/token']
 * };
 * ```
 *
 * @deprecated
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link https://styledictionary.com/reference/hooks/preprocessors/ | Style Dictionary: Preprocessor}
 */
export const theemoTokenPreprocessor: Preprocessor = {
  name: 'theemo/token',
  preprocessor: (dictionary) => {
    copyDollarField(dictionary);

    return dictionary;
  }
};
