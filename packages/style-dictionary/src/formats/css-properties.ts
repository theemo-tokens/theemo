import { fileHeader } from 'style-dictionary/utils';

import type { TokenType } from '@theemo/tokens';

import type { TransformedToken } from 'style-dictionary';
import type { Format } from 'style-dictionary/types';

const CSS_TYPE_MAPPING: Partial<Record<TokenType, string>> = {
  color: 'color',
  number: 'number',
  dimension: 'length',
  duration: 'time'
};

function tokenTypeToCSSType(type: TokenType): string {
  return CSS_TYPE_MAPPING[type] ?? '';
}

// same output as style-dictionary's private `addComment` with
// { commentStyle: 'long', commentPosition: 'above' }, which is not exported
function addLongCommentAbove(output: string, comment: string): string {
  const lines = comment.split('\n');
  if (lines.length > 1) {
    let block = '/**\n';
    for (const line of lines) {
      block += ` * ${line}\n`;
    }
    block += ' */';

    return `${block}\n${output}`;
  }

  return `/** ${comment} */\n${output}`;
}

function formatValue(value: unknown): string {
  // DTCG dimension and duration values are { value, unit } objects, a plain
  // template interpolation would render [object Object]
  if (value && typeof value === 'object' && 'value' in value && 'unit' in value) {
    const structured = value as { value: string | number; unit: string };

    if (typeof structured.value === 'number' && typeof structured.unit === 'string') {
      return `${structured.value}${structured.unit}`;
    }
  }

  return String(value);
}

export function formatTokenIntoCSSProperty(token: TransformedToken): string {
  const value = (token.value ?? token.$value) as string;

  const type = (token.type ?? token.$type) as TokenType;
  let output = `@property --${token.name} {\n  syntax: "<${tokenTypeToCSSType(type)}>";\n  inherits: true;\n  initial-value: ${formatValue(value)};\n}`;

  const comment = (token.description ?? token.$description ?? token.comment) as string;

  if (comment) {
    output = addLongCommentAbove(output, comment);
  }

  return output;
}

/**
 * Creates CSS `@property` tokens with a registered `type` so CSS knows what to
 * do with your value. CSS `@property`'s represent the _raw_ value and as such cannot contain references. For this the `isCSSProperty()` filter is available
 * to verify only those tokens suitable for use as `@property` will pass.
 *
 * @example
 *
 * Usage:
 *
 * ```js [config.js]
 * import StyleDictionary from 'style-dictionary';
 * import { isCSSProperty, cssPropertiesFormater } from '@theemo/style-dictionary';
 *
 * StyleDictionary.registerFormat(cssPropertiesFormater);
 *
 * export default {
 *   source: ['tokens/**\/*.json'],
 *   platforms: {
 *     css: {
 *       files: [
 *         {
 *           format: 'css/properties',
 *           destination: 'properties.css',
 *           filter: isCSSProperty
 *         }
 *       ]
 *     }
 *   }
 * };
 * ```
 *
 * @example
 *
 * Output:
 *
 * ```css
 * @property --palette-negative-500 {
 *   syntax: "<color>";
 *   inherits: true;
 *   initial-value: #a517e8;
 * }
 *
 * @property --sizing-base {
 *   syntax: "<length>";
 *   inherits: true;
 *   initial-value: 1em;
 * }
 *
 * @property --sizing-ratio {
 *   syntax: "<number>";
 *   inherits: true;
 *   initial-value: 1.3;
 * }
 * ```
 *
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link https://styledictionary.com/reference/hooks/formats/ | Style Dictionary: Formats}
 */
export const cssPropertiesFormater: Format = {
  name: 'css/properties',
  format: async ({ dictionary, file }) => {
    const header = await fileHeader({ file });

    const properties = dictionary.allTokens
      .map((element) => formatTokenIntoCSSProperty(element))
      .join('\n\n');

    return [header, properties].filter(Boolean).join('\n');
  }
};
