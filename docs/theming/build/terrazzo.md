# Terrazzo

[Terrazzo](https://terrazzo.app) takes DTCG design token JSON and generates code
for any platform (e.g. CSS, Sass, JS/TS, and more).

## Setup

For Terrazzo to understand [constraints](./constraints.md) to support all [CSS
build features](../build.md#supported-css-features), there is a token
interpreter as Terrazzo plugin.

```js [terrazzo.config.js]
import { defineConfig } from '@terrazzo/cli';
import { theemoInterpreter } from '@theemo/terrazzo';

export default defineConfig({
  tokens: ['tokens/super-theemo.resolver.json'],
  outDir: 'build/',
  plugins: [
    theemoInterpreter(),
    // ...
  ]
});
```

## Filter

tbd.
