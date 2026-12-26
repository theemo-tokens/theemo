# Style Dictionary

[Style Dictionary](https://styledictionary.com) can generate tokens for multiple
platforms (CSS, Android, iOS) but they can also be used to generate tokens for
the _same platform_ but under _different constraints_.

## Setup

To use all provided extension, register them all at once in the [config for Style
Dictionary](https://styledictionary.com/reference/config/).

At the time of writing Style Dictionary cannot read from a [DTCG
resolver](https://www.designtokens.org/tr/2025.10/resolver/), so
this is provided by Theemo and you have everything at your disposal.

```js [config.js] {2-4,7,10} twoslash
import StyleDictionary from 'style-dictionary';
import { dtcgResolver, registerTheemo } from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

export default {
  source: dtcgResolver('tokens/super-theemo.resolver.json'),
  platforms: {
    base: {
      transformGroup: 'theemo',
      buildPath: 'dist/',
      files: [
        {
          format: 'css/variables',
          destination: 'theemo.css',
        }
      ]
    }
  }
};
```

## Theemo Extensions

With
[`registerTheemo()`](../../api/@theemo/style-dictionary/functions/registerTheemo.md)
you have access to the following:

- Preprocessors
  - [`theemo/token`](../../api/@theemo/style-dictionary/variables/theemoTokenPreprocessor.md)
    (Style Dictionary >= v4)
  - [`theemo/dtcg/interpreter`](../../api/@theemo/style-dictionary/variables/dtcgInterpreter.md)
- Parsers
  - [W3C Parser](../../api/@theemo/style-dictionary/variables/w3cTokenJsonParser.md) (Style Dictionary < v4)
  - [`theemo/dtcg/parser`](../../api/@theemo/style-dictionary/variables/dtcgParser.md)
- Formats
  - [`css/properties`](../../api/@theemo/style-dictionary/variables/cssPropertiesFormater.md)
- Transforms
  - [`attribute/constraints`](../../api/@theemo/style-dictionary/variables/attributeConstraintsTransform.md)
  - [`attribute/contexts`](../../api/@theemo/style-dictionary/variables/attributeContextsTransform.md)
  - [`value/resolve-constraint`](../../api/@theemo/style-dictionary/variables/valueResolveConstraintTransform.md)
  - [`value/resolve-context`](../../api/@theemo/style-dictionary/variables/valueResolveContextTransform.md)
  - [`color/transforms`](../../api/@theemo/style-dictionary/variables/colorTransform.md)
  - [`color/css/light-dark`](../../api/@theemo/style-dictionary/variables/colorCssLightDarkTransform.md)
- Transform Groups
  - [`theemo`](../../api/@theemo/style-dictionary/variables/theemoTransformGroup.md)

## Filter

.... tbd.
