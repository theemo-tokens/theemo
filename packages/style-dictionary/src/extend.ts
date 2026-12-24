import { dtcgInterpreter, dtcgParser } from './dtcg';
import { cssPropertiesFormater } from './formats/css-properties';
import { w3cTokenJsonParser } from './parsers/w3c-token-json-parser';
import { theemoTokenPreprocessor } from './preprocessors/theemo-token';
import { attributeConstraintsTransform } from './transforms/attribute-constraints';
import { attributeContextsTransform } from './transforms/attribute-contexts';
import { colorCssLightDarkTransform } from './transforms/color-css-light-dark';
import { colorTransform } from './transforms/color-transforms';
import { valueResolveConstraintTransform } from './transforms/value-resolve-constraint';
import { valueResolveContextTransform } from './transforms/value-resolve-context';

import type StyleDictionary from 'style-dictionary';

/**
 * Register all theemo extensions with style dictionary
 *
 * @example
 *
 * In your style dictionary config:
 *
 * ```js
 * import StyleDictionary from 'style-dictionary';
 * import { registerTheemo } from '@theemo/style-dictionary';
 *
 * registerTheemo(StyleDictionary);
 *
 * // ...
 * ```
 * @see [Extending Style Dictionary](https://theemo.io/sync/style-dictionary/extensions)
 * @param styleDictionary
 */
export const registerTheemo = (styleDictionary: StyleDictionary): void => {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (styleDictionary.registerPreprocessor) {
    styleDictionary.registerPreprocessor(theemoTokenPreprocessor);
    styleDictionary.registerPreprocessor(dtcgInterpreter);
  } else {
    styleDictionary.registerParser(w3cTokenJsonParser);
  }

  // the dtcg resolver polyfill requires style dictionary v4+, where register
  // hooks take a ({ contents, filePath }) parser interface
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (styleDictionary.registerParser) {
    styleDictionary.registerParser(dtcgParser);
  }

  styleDictionary.registerFormat(cssPropertiesFormater);

  styleDictionary.registerTransform(attributeConstraintsTransform);
  styleDictionary.registerTransform(attributeContextsTransform);
  styleDictionary.registerTransform(valueResolveConstraintTransform);
  styleDictionary.registerTransform(valueResolveContextTransform);
  styleDictionary.registerTransform(colorTransform);
  styleDictionary.registerTransform(colorCssLightDarkTransform);

  styleDictionary.registerTransformGroup({
    name: 'theemo',
    transforms: [
      'name/kebab',
      'attribute/constraints',
      'attribute/contexts',
      'value/resolve-constraint',
      'value/resolve-context',
      'color/transforms',
      'color/css/light-dark',
      'color/css',
      'fontFamily/css',
      'cubicBezier/css',
      'strokeStyle/css/shorthand',
      'border/css/shorthand',
      'typography/css/shorthand',
      'transition/css/shorthand',
      'shadow/css/shorthand',
      'time/seconds'
    ]
  });
};
