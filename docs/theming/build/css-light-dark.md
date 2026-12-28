# CSS `light-dark()`

Converting tokens into CSS custom properties is the most straight forward
approach. At the same time, `color-scheme` tokens can be converted using the CSS
`light-dark()` function.

## Input

The `color-scheme` feature is authored the DTCG way: the resolver document
declares the modifier with one file per feature value, each file contains the
tokens that apply in that permutation, the set carries the tokens that never
vary.

::: code-group

```json [theme.resolver.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/resolver.json",
  "version": "2025.10",
  "sets": {
    "base": {
      "sources": [{ "$ref": "./intents/action.tokens.json" }]
    }
  },
  "modifiers": {
    "color-scheme": {
      "contexts": {
        "light": [{ "$ref": "./modifiers/color-scheme/light.tokens.json" }],
        "dark": [{ "$ref": "./modifiers/color-scheme/dark.tokens.json" }]
      },
      "default": "light"
    }
  },
  "resolutionOrder": [
    { "$ref": "#/sets/base" },
    { "$ref": "#/modifiers/color-scheme" }
  ]
}
```

```json [intents/action.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "intent": {
    "action": {
      "base": {
        "background": {
          "$value": "{palette.brand.500}",
          "$description": "",
          "$type": "color"
        },
        "border": {
          "$value": "{intent.action.base.background}",
          "$description": "",
          "$type": "color"
        },
        "text": {
          "$value": "{palette.letters.brand-highlight}",
          "$description": "",
          "$type": "color"
        }
      }
    }
  }
}
```

```json [modifiers/color-scheme/light.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "layout": {
    "background": {
      "$value": "{palette.structure.white}",
      "$description": "",
      "$type": "color"
    },
    "contrast": {
      "$value": "{palette.structure.900}",
      "$description": "",
      "$type": "color"
    }
  }
}
```

```json [modifiers/color-scheme/dark.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "layout": {
    "background": {
      "$value": "{palette.structure.200}",
      "$description": "",
      "$type": "color"
    },
    "contrast": {
      "$value": "{palette.structure.400}",
      "$description": "",
      "$type": "color"
    }
  }
}
```

:::

## Configuration

Both tools write the tokens as CSS custom properties, Style Dictionary with its
`css/variables` format, Terrazzo with `@terrazzo/plugin-css`. They can be
another file next to tokens converted to
[`@property`](./css-at-property.md). To do that, a set of filters is needed to
only pick qualified tokens for that format.

Filters:

- Can't be a CSS `@property`
- Can match the `color-scheme` feature constraint
- Can't be any other constraint

::: code-group

```js [config.js] twoslash
import StyleDictionary from 'style-dictionary';

import {
  dtcgResolver,
  isConstrainedToken,
  isCSSProperty,
  matchesConstraints,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

/** @type import("style-dictionary/types").Config */
export default {
  source: dtcgResolver('theme.resolver.json'),
  parsers: ['theemo/dtcg/resolver'],
  preprocessors: ['theemo/token-interpreter', 'theemo/token'],
  platforms: {
    css: {
      transformGroup: 'theemo',
      buildPath: 'build/',
      options: {
        outputReferences: true,
        showFileHeader: false
      },
      files: [
        {
          format: 'css/properties',
          destination: 'properties.css',
          filter: isCSSProperty
        },
        { // [!code focus:14]
          format: 'css/variables',
          destination: 'vars.css',
          filter: (token) =>
            // when no CSS property
            !isCSSProperty(token) &&
            // and matches color-scheme constraint
            (matchesConstraints(token, {
              features: {
                'color-scheme': ['light', 'dark']
              }
            }) ||
              // but no other constraint
              !isConstrainedToken(token))
        }
      ]
    }
  }
};
```

```js [terrazzo.config.js] twoslash
import { defineConfig } from '@terrazzo/cli';
import css from '@terrazzo/plugin-css';
import {
  isConstrainedToken,
  isCSSProperty,
  matchesConstraints,
  theemoTokenInterpreter,
  transformTheemoValue
} from '@theemo/terrazzo';

const COLOR_SCHEME = 'color-scheme';

export default defineConfig({
  tokens: ['theme.resolver.json'],
  outDir: 'build/',
  plugins: [
    theemoTokenInterpreter(),
    css({
      filename: 'vars.css',
      transform: transformTheemoValue,
      permutations: [
        { // [!code focus:15]
          // the default permutation merges light and dark entries into a
          // single light-dark() declaration, tokens that vary in other
          // features are dropped by returning an empty string
          input: {},
          transform: (token, options) =>
            !isCSSProperty(token) &&
            (!isConstrainedToken(token) ||
              matchesConstraints(token, {
                features: { [COLOR_SCHEME]: ['light', 'dark'] }
              }))
              ? transformTheemoValue(token, options)
              : '',
          prepare: (contents) => `:root {\n  ${contents}\n  color-scheme: light dark;\n}`
        }
      ]
    })
  ]
});
```

:::

## Output

```css [vars.css]
:root {
  --layout-background: light-dark(var(--palette-structure-white), var(--palette-structure-200));
  --layout-contrast: light-dark(var(--palette-structure-900), var(--palette-structure-400));
  --intent-action-base-text: var(--palette-letters-brand-highlight);
  --intent-action-base-background: var(--palette-brand-500);
  --intent-action-base-border: var(--intent-action-base-background);
  /* ... more tokens ... */
}
```

## Related

- [Configure color scheme for `theemo build`](../../config/build.md#color-scheme)
