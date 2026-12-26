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
 * The `theemo` transform group, registered by {@link registerTheemo | `registerTheemo()`}.
 *
 * The following transforms are included ([S] Style Dictionary [T] Theemo)
 *
 * - <StyleDictionaryIcon/> [`name/kebab`](https://styledictionary.com/reference/hooks/transforms/predefined/#namekebab)
 * - <TheemoIcon/> {@link attributeConstraintsTransform | `attribute/constraints`}
 * - <TheemoIcon/> {@link attributeContextsTransform | `attribute/contexts`}
 * - <TheemoIcon/> {@link valueResolveConstraintTransform | `value/resolve-constraint`}
 * - <TheemoIcon/> {@link valueResolveContextTransform | `value/resolve-context`}
 * - <TheemoIcon/> {@link colorTransform | `color/transforms`}
 * - <TheemoIcon/> {@link colorCssLightDarkTransform | `color/css/light-dark`}
 * - <StyleDictionaryIcon/> [`color/css`](https://styledictionary.com/reference/hooks/transforms/predefined/#colorcss)
 * - <StyleDictionaryIcon/> [`fontFamily/css`](https://styledictionary.com/reference/hooks/transforms/predefined/#fontfamilycss)
 * - <StyleDictionaryIcon/> [`cubicBezier/css`](https://styledictionary.com/reference/hooks/transforms/predefined/#cubicbeziercss)
 * - <StyleDictionaryIcon/> [`strokeStyle/css/shorthand`](https://styledictionary.com/reference/hooks/transforms/predefined/#strokestylecssshorthand)
 * - <StyleDictionaryIcon/> [`border/css/shorthand`](https://styledictionary.com/reference/hooks/transforms/predefined/#bordercssshorthand)
 * - <StyleDictionaryIcon/> [`typography/css/shorthand`](https://styledictionary.com/reference/hooks/transforms/predefined/#typographycssshorthand)
 * - <StyleDictionaryIcon/> [`transition/css/shorthand`](https://styledictionary.com/reference/hooks/transforms/predefined/#transitioncssshorthand)
 * - <StyleDictionaryIcon/> [`shadow/css/shorthand`](https://styledictionary.com/reference/hooks/transforms/predefined/#shadowcssshorthand)
 * - <StyleDictionaryIcon/> [`time/seconds`](https://styledictionary.com/reference/hooks/transforms/predefined/#timeseconds)
 *
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link attributeConstraintsTransform | `transform: attribute/constraints`}
 * @see {@link attributeContextsTransform | `transform: attribute/contexts`}
 * @see {@link valueResolveConstraintTransform | `transform: value/resolve-constraint`}
 * @see {@link valueResolveContextTransform | `transform: value/resolve-context`}
 * @see {@link colorTransform | `transform: color/transforms`}
 * @see {@link colorCssLightDarkTransform | `transform: color/css/light-dark`}
 */
export const theemoTransformGroup: { name: string; transforms: string[] } = {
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
};

/**
 * Register all theemo extensions with style dictionary
 *
 * The filters are designed to work with the metadata theemo attaches to a
 * token, helpful to shape the platforms in style dictionary.
 *
 * Extensions:
 *
 * - Preprocessors
 *   - {@link theemoTokenPreprocessor | `theemo/token` (Style Dictionary >= v4)}
 *   - {@link dtcgInterpreter | `theemo/dtcg/interpreter`}
 * - Parsers
 *   - {@link w3cTokenJsonParser | `W3C Parser` (Style Dictionary < v4)}
 *   - {@link dtcgParser | `theemo/dtcg/resolver` a DTCG resolver for Style-Dictionary}
 * - Formats
 *   - {@link cssPropertiesFormater | `css/properties`}
 * - Transforms
 *   - {@link attributeConstraintsTransform | `attribute/constraints`}
 *   - {@link attributeContextsTransform | `attribute/contexts`}
 *   - {@link valueResolveConstraintTransform | `value/resolve-constraint`}
 *   - {@link valueResolveContextTransform | `value/resolve-context`}
 *   - {@link colorTransform | `color/transforms`}
 *   - {@link colorCssLightDarkTransform | `color/css/light-dark`}
 * - Transform Groups
 *   - {@link theemoTransformGroup | `theemo`}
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
 *
 * @see [Extending Style Dictionary](https://theemo.io/sync/style-dictionary/extensions)
 * @see {@link theemoTokenPreprocessor | `preprocessor: theemo/token`}
 * @see {@link dtcgInterpreter | `preprocessor: theemo/dtcg/interpreter`}
 * @see {@link w3cTokenJsonParser | `parser: theemo/w3c-json-parser`}
 * @see {@link dtcgParser | `parser: theemo/dtcg/resolver`}
 * @see {@link cssPropertiesFormater | `format: css/properties`}
 * @see {@link theemoTransformGroup | `transformGroup: theemo`}
 * @see {@link attributeConstraintsTransform | `transform: attribute/constraints`}
 * @see {@link attributeContextsTransform | `transform: attribute/contexts`}
 * @see {@link valueResolveConstraintTransform | `transform: value/resolve-constraint`}
 * @see {@link valueResolveContextTransform | `transform: value/resolve-context`}
 * @see {@link colorTransform | `transform: color/transforms`}
 * @see {@link colorCssLightDarkTransform | `transform: color/css/light-dark`}
 *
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

  styleDictionary.registerTransformGroup(theemoTransformGroup);
};
