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
already is present on the token. Some conversions, such as
[`light-dark()`](./css-custom-properties-light-dark.md) are only possible when
knowledge is at the token.

Theemo extends [Style Dictionary](./style-dictionary.md) and
[Terrazzo](./terrazzo.md) with interpreters to transfer knowledge from resolvers
to the token itself to allow for modern, platform-native transforms.

## Interpreter

### Input

```json [density.tokens.json]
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

In order to filter for tokens, we will set the `constraints` on the platform
itself and then use the `isConstrainedByPlatform()` to match tokens against them.

```js [config.js] {22-26,35}
import StyleDictionary from 'style-dictionary';

import {
  isConstrainedByPlatform,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

/** @type import("style-dictionary/types").Config */
const config = {
  source: ['tokens/**/*.json'],
  preprocessors: ['theemo/token'],
  platforms: {
    css: {
      // ...
    },
    // constrained tokens (to combine them later under given selectors)
    'density-comfortable': {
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
          destination: `density-comfortable.css`,
          filter: isConstrainedByPlatform
        }
      ]
    }
  }
};

export default config;
```

This is apparently for _one_ constraint match. Usually there are more such
values, so it is prime candidate to turn these into functions:

```js [config.js] twoslash
import StyleDictionary from 'style-dictionary';

import {
  isConstrainedByPlatform,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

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
  source: ['tokens/**/*.json'],
  preprocessors: ['theemo/token'],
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
