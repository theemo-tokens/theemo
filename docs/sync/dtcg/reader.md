# DTCG Reader

The reader turns DTCG files into a theemo token collection, using
[`@terrazzo/parser`](https://terrazzo.app) to resolve sets and modifiers.

To start use `dtcgReader()` from `@theemo/dtcg`. Here is a basic config as
template:

```ts [theemo.config.js]
import { dtcgReader } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        files: 'tokens/**/*.json'
      })
    }
  }
});
```

## Files

Point `files` at one glob or an array of globs to read tokens across several
sources, which the reader then merges into a single collection. A
`*.resolver.json` file within the sources is picked up automatically, so sets and
modifiers apply without extra setup. See [`files`](../../config/sync/dtcg-reader.md#files)
and [`resolver`](../../config/sync/dtcg-reader.md#resolver) for the reference.

## Configuration

Customize how tokens and contexts are interpreted. Full types, defaults and
examples live in the [DTCG Reader Options](../../config/sync/dtcg-reader.md):

- [`files`](../../config/sync/dtcg-reader.md#files)
- [`resolver`](../../config/sync/dtcg-reader.md#resolver)
- [`considerContext()`](../../config/sync/dtcg-reader.md#considercontext)
- [`getConstraints()`](../../config/sync/dtcg-reader.md#getconstraints)
- [`getNameFromToken()`](../../config/sync/dtcg-reader.md#getnamefromtoken)
- [`getPropertiesForToken()`](../../config/sync/dtcg-reader.md#getpropertiesfortoken)
- [`skipLint`](../../config/sync/dtcg-reader.md#skiplint)
- [`logLevel`](../../config/sync/dtcg-reader.md#loglevel)
