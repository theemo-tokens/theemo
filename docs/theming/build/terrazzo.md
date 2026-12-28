# Terrazzo

[Terrazzo](https://terrazzo.app) takes DTCG design token JSON and generates code
for any platform (e.g. CSS, Sass, JS/TS, and more).

## Setup

For Terrazzo to understand [constraints](./constraints.md) to support all [CSS
build features](../build.md#supported-css-features), there is a token
interpreter as Terrazzo plugin.

```js [terrazzo.config.js]
import { defineConfig } from '@terrazzo/cli';
import { theemoTokenInterpreter } from '@theemo/terrazzo';

export default defineConfig({
  tokens: ['tokens/super-theemo.resolver.json'],
  outDir: 'build/',
  plugins: [
    theemoTokenInterpreter(),
    // ...
  ]
});
```

## Filter

The filters are siblings of `@theemo/style-dictionary`, applied to annotated
terrazzo tokens:

- [`isConstrainedToken()`](../../api/@theemo/terrazzo/functions/isConstrainedToken.md)
- [`isNoConstrainedToken()`](../../api/@theemo/terrazzo/functions/isNoConstrainedToken.md)
- [`matchesConstraints()`](../../api/@theemo/terrazzo/functions/matchesConstraints.md)
- [`isComputedToken()`](../../api/@theemo/terrazzo/functions/isComputedToken.md)
- [`isNoComputedToken()`](../../api/@theemo/terrazzo/functions/isNoComputedToken.md)
- [`isCSSProperty()`](../../api/@theemo/terrazzo/functions/isCSSProperty.md)
- [`isNoCSSProperty()`](../../api/@theemo/terrazzo/functions/isNoCSSProperty.md)
- [`isReferenceToken()`](../../api/@theemo/terrazzo/functions/isReferenceToken.md)
- [`isNoReferenceToken()`](../../api/@theemo/terrazzo/functions/isNoReferenceToken.md)
