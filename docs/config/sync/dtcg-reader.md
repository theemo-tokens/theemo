# DTCG Reader Options

- [`DtcgReaderConfig`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md)

## `files`

- **Type**: [`string | string[]`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#files)
- **Default**: all JSON files under `tokens/`

Accepts one glob or an array of globs, resolved from the current working
directory.

```ts [theemo.config.js]
import { dtcgReader } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        files: ['tokens/**/*.tokens.json', 'tokens/*.resolver.json']
      })
    }
  }
});
```

A `*.resolver.json` file within the sources is picked up automatically. Point at
one explicitly with [`resolver`](#resolver) if you keep it elsewhere.

## `resolver`

- **Type**: [`string`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#resolver)

Explicit path to a resolver file. When omitted, a `*.resolver.json` file within
[`files`](#files) is used, if present.

```ts [theemo.config.js]
import { dtcgReader } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        files: 'tokens/**/*.json',
        resolver: 'tokens/theme.resolver.json'
      })
    }
  }
});
```

## `considerContext()`

- **Type**: [`DtcgReaderConfig.considerContext`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#considercontext)
- **Default**: every context is considered

Skip the modifier contexts you do not want to read. It receives the modifier
name (e.g. `color-scheme`) and the context name (e.g. `dark`) and returns `true`
when the context should produce a constrained value.

```ts [theemo.config.js]
import { dtcgReader } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        considerContext(modifier: string, context: string) {
          return !(modifier === 'density' && context === 'comfortable');
        }
      })
    }
  }
});
```

## `getConstraints()`

- **Type**: [`DtcgReaderConfig.getConstraints`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#getconstraints)
- **Default**:
  [`defaultGetConstraints()`](../../api/@theemo/dtcg/functions/defaultGetConstraints.md)
- **Related**: [Sets and modifiers](../../sync/dtcg.md#sets-and-modifiers)

Map a modifier context onto theemo constraints. By default `light`/`dark` map
onto the `color-scheme` feature, `less`/`more` onto `color-contrast`, and
`no-preference`/`reduce` onto `motion`. Any other modifier maps its name onto a
feature with the context as its value. Return `undefined` to skip a context.

```ts [theemo.config.js]
import { dtcgReader, getConstraints } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        getConstraints(modifier: string, context: string) {
          if (modifier === 'theme') {
            return { features: { 'color-scheme': context } };
          }

          return getConstraints(modifier, context);
        }
      })
    }
  }
});
```

## `getNameFromToken()`

- **Type**: [`DtcgReaderConfig.getNameFromToken`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#getnamefromtoken)
- **Default**: the token id

Override the token name the reader assigns. Receives the parsed token and returns
the theemo token name.

```ts [theemo.config.js]
import { dtcgReader } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        getNameFromToken(token) {
          return token.id.replace(/^font./, '');
        }
      })
    }
  }
});
```

## `getPropertiesForToken()`

- **Type**: [`DtcgReaderConfig.getPropertiesForToken`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#getpropertiesfortoken)
- **Default**: `undefined`

Attach extra properties to the token. The returned object is merged onto the
theemo token, so you can carry information from the source file into the
collection (for example into the [lexer](../../sync/lexer.md)).

```ts [theemo.config.js]
import { dtcgReader } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({
        getPropertiesForToken(token) {
          return {
            $description: token.$description
          };
        }
      })
    }
  }
});
```

## `skipLint`

- **Type**: [`boolean`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#skiplint)
- **Default**: `true`

Skip Terrazzo's linting step over the parsed files.

## `logLevel`

- **Type**: [`LogLevel`](../../api/@theemo/dtcg/interfaces/DtcgReaderConfig.md#loglevel)
- **Default**: `'error'`

Logging level of the underlying [`@terrazzo/parser`](https://terrazzo.app).
