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
        files: 'dtcg/**/*.json'
      })
    }
  }
});
```

## Files

`files` accepts one glob or an array of globs, resolved from the current working
directory. The default is every JSON file under `tokens/`.

```ts
dtcgReader({ files: ['dtcg/**/*.tokens.json', 'dtcg/*.resolver.json'] })
```

A `*.resolver.json` file within the sources is picked up automatically. Point at
one explicitly with `resolver` if you keep it elsewhere.

## Without a resolver

When there is no resolver, files are interpreted the way Figma exports variable
collections with modes: a directory holding several files that share token names
becomes a modifier, each file being one context. The context is chosen as the
default from `default`, `base`, `light`, `less`, `no-preference`, otherwise the
first file.

For the earlier `intents` example, reading `Theme/Light.json` and `Theme/Dark.json`
yields one token whose value is constrained per color scheme.

## Configuration

Customize how tokens and contexts are interpreted:

- `files` - glob(s) of token files, defaults to `tokens/**/*.json`
- `resolver` - explicit path to a resolver file
- `considerContext(modifier, context)` - skip contexts you do not want
- `getConstraints(modifier, context)` - map a context onto theemo constraints
- `getNameFromToken(token)` - override the token name (defaults to the id)
- `getPropertiesForToken(token)` - attach extra properties to the token
- `skipLint` - skip Terrazzo linting (defaults to `true`)
- `logLevel` - Terrazzo logger level (defaults to `error`)

## Types

The reader writes to the theemo token model, so the DTCG types it understands
(`color`, `dimension`, `typography`, `shadow`, ...) come back in theemo's value
form. Composite DTCG types that theemo spells differently are mapped: `border`
becomes `stroke`, `string` becomes `content`, and `boolean`/`link` become
`unknown`.
