# Constraints

For converting tokens with multiple values (Theemo calls them [_constrained
values_](../../design-tokens/internals.md#constrained-values)) two practices
have been established for Style Dictionary: Multiple files (one for each
constraint) or single file tokens (with multiple values). The idea for multiple
files has been adopted by DTCG spec.

Here is a comparison:

| Criteria | Multi File | Single File |
| -------- | ---------- | ----------- |
| Knowledge | Knowledge is with the file itself (filename?) or the resolver | Knowledge stays with the token |
| Reading | You see all tokens for one constraint | You see all constrained values for one token |
| Authoring | Better at changing values for one constraint | Better changing on a token-by-token basis |
| Building | Not all conversion of token into CSS are possible (knowledge is somewhere else) | All knowledge is available, every conversion is possible |

For most of the time multi vs. single file is a choice of personal flavor and
technology can greatly assisst here (using Figma, PenPot or Token Studio).
When it comes to token conversion into platform (eg CSS) values, the single file
approach shows its advantage, as all the knowledge needed to transform a token
already is present on the token. Some conversions are only possible then, such as
[`light-dark()`](./css-custom-properties-light-dark.md).

Theemo extends [Style Dictionary](./style-dictionary.md) and
[Terrazzo](./terrazzo.md) with interpreters to transfer knowledge from resolvers
to the token itself to allow for modern, platform-native transforms.

## Interpreter

### Input

A feature is authored the DTCG way: the resolver document declares the modifier
with one file per feature value, each file contains only the tokens that differ
in that permutation.

::: code-group

```json [theme.resolver.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/resolver.json",
  "version": "2025.10",
  "modifiers": {
    "density": {
      "contexts": {
        "comfortable": [{ "$ref": "./modifiers/density/comfortable.tokens.json" }],
        "spacious": [{ "$ref": "./modifiers/density/spacious.tokens.json" }],
        "compact": [{ "$ref": "./modifiers/density/compact.tokens.json" }]
      },
      "default": "comfortable"
    }
  },
  "resolutionOrder": [
    { "$ref": "#/modifiers/density" }
  ]
}
```

```json [modifiers/density/comfortable.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "spacing": {
    "density": {
      "$value": 1,
      "$type": "number"
    }
  }
}
```

```json [modifiers/density/spacious.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "spacing": {
    "density": {
      "$value": 1.2,
      "$type": "number"
    }
  }
}
```

```json [modifiers/density/compact.tokens.json]
{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "spacing": {
    "density": {
      "$value": 0.8,
      "$type": "number"
    }
  }
}
```

:::

### Config

Both tools get the interpretation with a single addition, each registers its
own interpreter.

::: code-group

```js [config.js]
import StyleDictionary from 'style-dictionary';
import { dtcgResolver, registerTheemo } from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

export default {
  source: dtcgResolver('theme.resolver.json'),
  parsers: ['theemo/dtcg/resolver'],
  preprocessors: ['theemo/token-interpreter', 'theemo/token'],
};
```

```js [terrazzo.config.js]
import { defineConfig } from '@terrazzo/cli';
import { theemoTokenInterpreter } from '@theemo/terrazzo';

export default defineConfig({
  tokens: ['theme.resolver.json'],
  plugins: [theemoTokenInterpreter()]
});
```

:::

### Compiled

During the build the interpreter folds the modifier files back onto the base
token, it writes a value entry per permutation, with the feature it
belongs to. That is the single-file form the [design token
internals](../../design-tokens/internals.md#constrained-values) describe:

```json [token]
{
  "spacing": {
    "density": {
      "$value": [
        {
          "value": 1,
          "features": {
            "density": "comfortable"
          }
        },
        {
          "value": 1.2,
          "features": {
            "density": "spacious"
          }
        },
        {
          "value": 0.8,
          "features": {
            "density": "compact"
          }
        }
      ],
      "$description": "",
      "$type": "number"
    }
  }
}
```

## Build

### Configuration

Each feature value gets its own output file, to combine them later under given
selectors. Both tools filter for the tokens that vary within the feature value
of the current output.

::: code-group

```js [config.js] twoslash
import StyleDictionary from 'style-dictionary';

import {
  dtcgResolver,
  isConstrainedByPlatform,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

// the platform declares its constraints, value/resolve-constraint picks the
// matching entry, attribute/constraints copies the declaration onto the token,
// so isConstrainedByPlatform() selects exactly the varying tokens
function makeDensityPlatform(density) {
  return {
    transformGroup: 'theemo',
    buildPath: 'build/',
    constraints: {
      features: {
        density: density
      }
    },
    options: {
      outputReferences: true,
      showFileHeader: false
    },
    files: [
      {
        format: 'css/variables',
        destination: `density-${density}.css`,
        filter: isConstrainedByPlatform
      }
    ]
  };
}

/** @type import("style-dictionary/types").Config */
export default {
  source: dtcgResolver('theme.resolver.json'),
  parsers: ['theemo/dtcg/resolver'],
  preprocessors: ['theemo/token-interpreter', 'theemo/token'],
  platforms: {
    css: {
      // ...
    },
    // constrained tokens (to combine them later under given selectors)
    'density-comfortable': makeDensityPlatform('comfortable'),
    'density-spacious': makeDensityPlatform('spacious'),
    'density-compact': makeDensityPlatform('compact')
  }
};
```

```js [terrazzo.config.js] twoslash
import { defineConfig } from '@terrazzo/cli';
import css from '@terrazzo/plugin-css';
import {
  matchesConstraints,
  theemoTokenInterpreter,
  transformTheemoValue
} from '@theemo/terrazzo';

// terrazzo resolves the modifier of a permutation natively, plugin-css builds
// one file per permutation, matchesConstraints() keeps only the tokens that
// vary under the feature value, an empty string drops everything else
function densityPermutation(density) {
  return {
    input: { density },
    transform: (token, options) =>
      matchesConstraints(token, { features: { density } })
        ? transformTheemoValue(token, options)
        : '',
    prepare: (contents) => `:root {\n  ${contents}\n}`
  };
}

export default defineConfig({
  tokens: ['theme.resolver.json'],
  outDir: 'build/',
  plugins: [
    theemoTokenInterpreter(),
    ...['comfortable', 'spacious', 'compact'].map((density) =>
      css({
        filename: `density-${density}.css`,
        transform: transformTheemoValue,
        permutations: [densityPermutation(density)]
      })
    )
  ]
});
```

:::

### Output

::: code-group

```css [density-compact.css]
:root {
  --spacing-density: 0.8;
}
```

```css [density-comfortable.css]
:root {
  --spacing-density: 1;
}
```

```css [density-spacious.css]
:root {
  --spacing-density: 1.2;
}
```

:::

## Related

- [Configure custom features for `theemo build`](../../config/build.md#custom)
