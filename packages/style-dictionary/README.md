# `@theemo/style-dictionary`

Extensions for [Style Dictionary](https://styledictionary.com) to build theme CSS
from Theemo tokens. It registers a DTCG resolver parser, preprocessors, formats
and transforms that understand Theemo computed and constrained values.

## Installation

```sh
pnpm add -D @theemo/style-dictionary
```

## Usage

```js [config.js]
import StyleDictionary from 'style-dictionary';

import { dtcgResolver, registerTheemo } from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

export default {
  source: dtcgResolver('tokens/super-theemo.resolver.json'),
  parsers: ['theemo/dtcg/parser'],
  preprocessors: ['theemo/token-interpreter'],
  platforms: {
    css: {
      transformGroup: 'theemo',
      buildPath: 'dist/',
      files: [{ format: 'css/variables', destination: 'theemo.css' }]
    }
  }
};
```

## Documentation

- [Style Dictionary Extensions](https://theemo.io/theming/build/style-dictionary)
