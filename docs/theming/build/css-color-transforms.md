# CSS Color Transforms

Theemo supports color transformations, either at build time or at runtime by
generating CSS color transform functions.

::: warning

The output is using `hsl()` function. Meanwhile DTCG has added support for
mulitiple color functions in the [Design Tokens Color
Module](https://tr.designtokens.org/color/). The implementation in  Theemo
landed earlier and does not support the new format yet.

[See Issue #1434](https://github.com/theemo-tokens/theemo/issues/1434)
:::

## Input

The theme is authored the DTCG way: the resolver document lists the token
files, and color transforms are stored in the `io.theemo` extension, the
interpreter turns them into the computed value shape `{ value, transforms }`.

::: code-group

```json [theme.resolver.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/resolver.json",
  "version": "2025.10",
  "sets": {
    "internal": {
      "sources": [{ "$ref": "./palette.tokens.json" }]
    },
    "intents": {
      "sources": [{ "$ref": "./intents/action.tokens.json" }]
    }
  },
  "resolutionOrder": [
    { "$ref": "#/sets/internal" },
    { "$ref": "#/sets/intents" }
  ]
}s
```

```json [palette.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "palette": {
    "brand": {
      "red": {
        "$value": "#e41b1b",
        "$description": "",
        "$type": "color"
      },
      "400": {
        "$value": "{palette.brand.500}",
        "$description": "",
        "$type": "color",
        "$extensions": {
          "io.theemo": {
            "transforms": {
              "lightness": -10
            }
          }
        }
      },
      "500": {
        "$value": "{palette.brand.red}",
        "$description": "",
        "$type": "color"
      },
      "600": {
        "$value": "{palette.brand.500}",
        "$description": "",
        "$type": "color",
        "$extensions": {
          "io.theemo": {
            "transforms": {
              "lightness": 10
            }
          }
        }
      }
    }
  }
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
      },
      "disabled": {
        "background": {
          "$value": "{intent.action.base.background}",
          "$description": "",
          "$type": "color",
          "$extensions": {
            "io.theemo": {
              "transforms": {
                "alpha": -35
              }
            }
          }
        },
        "border": {
          "$value": "{intent.action.base.border}",
          "$description": "",
          "$type": "color",
          "$extensions": {
            "io.theemo": {
              "transforms": {
                "alpha": -35
              }
            }
          }
        },
        "text": {
          "$value": "{intent.action.base.text}",
          "$description": "",
          "$type": "color",
          "$extensions": {
            "io.theemo": {
              "transforms": {
                "alpha": -35
              }
            }
          }
        }
      }
    }
  }
}
```

:::

## Configuration

Both tools turn a token that carries `io.theemo` transforms into a runtime CSS
color function, keeping the reference to the base color intact.

In addition to the config used at [CSS custom properties & CSS
`light-dark()`](./css-custom-properties-light-dark.md) token conversions, the
Style Dictionary config adds the `useCSSColorTransform` flag to tell the
[`color/transforms`](../../api/@theemo/style-dictionary/variables/colorTransform.md)
transform to output using CSS color functions. Terrazzo has no such flag, the
[`transformTheemoValue`](../../api/@theemo/terrazzo/functions/transformTheemoValue.md)
always outputs the CSS color functions.

::: code-group

```js [config.js] {25} twoslash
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
        showFileHeader: false,
        useCSSColorTransform: true
      },
      files: [
        {
          format: 'css/properties',
          destination: 'properties.css',
          filter: isCSSProperty
        },
        {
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
import { theemoTokenInterpreter, transformTheemoValue } from '@theemo/terrazzo';

export default defineConfig({
  tokens: ['theme.resolver.json'],
  outDir: 'build/',
  plugins: [
    theemoTokenInterpreter(),
    css({
      filename: 'vars.css',
      transform: transformTheemoValue
    })
  ]
});
```

:::

## Output

### Runtime CSS color functions

Terrazzo always, and Style Dictionary when setting `useCSSColorTransform: true`,
output the color transforms as CSS color functions.

```css [vars.css]
:root {
  --palette-brand-500: var(--palette-brand-red);
  --palette-brand-100: hsl(from var(--palette-brand-500) h s calc(l - 40));
  --palette-brand-200: hsl(from var(--palette-brand-500) h s calc(l - 30));
  --palette-brand-300: hsl(from var(--palette-brand-500) h s calc(l - 20));
  --palette-brand-400: hsl(from var(--palette-brand-500) h s calc(l - 10));
  --palette-brand-600: hsl(from var(--palette-brand-500) h s calc(l + 10));
  --palette-brand-700: hsl(from var(--palette-brand-500) h s calc(l + 20));
  --palette-brand-800: hsl(from var(--palette-brand-500) h s calc(l + 30));
  --palette-brand-900: hsl(from var(--palette-brand-500) h s calc(l + 40));
  --intent-action-base-text: var(--palette-letters-brand-highlight);
  --intent-action-base-background: var(--palette-brand-500);
  --intent-action-base-border: var(--intent-action-base-background);
  --intent-action-disabled-text: hsl(from var(--intent-action-base-text) h s l / 0.65);
  --intent-action-disabled-background: hsl(from var(--intent-action-base-background) h s l / 0.65);
  --intent-action-disabled-border: hsl(from var(--intent-action-base-border) h s l / 0.65);
  /* ... more tokens ... */
}
```

### Build time conversion

Only Style Dictionary can compute the colors at build time, when setting
`useCSSColorTransform: false`. Use this, when your browser support doesn't
include CSS color functions yet. Terrazzo has no equivalent.

```css [vars.css]
:root {
  --palette-brand-500: var(--palette-brand-red);
  --palette-brand-100: #2e0505;
  --palette-brand-200: #5b0b0b;
  --palette-brand-300: #891010;
  --palette-brand-400: #b61616;
  --palette-brand-600: #e94949;
  --palette-brand-700: #ef7676;
  --palette-brand-800: #f4a4a4;
  --palette-brand-900: #fad1d1;
  --intent-action-base-text: var(--palette-letters-brand-highlight);
  --intent-action-base-background: var(--palette-brand-500);
  --intent-action-base-border: var(--intent-action-base-background);
  --intent-action-disabled-text: rgba(255, 236, 64, 0.65);
  --intent-action-disabled-background: rgba(228, 27, 27, 0.65);
  --intent-action-disabled-border: rgba(228, 27, 27, 0.65);
  /* ... more tokens ... */
}
```
