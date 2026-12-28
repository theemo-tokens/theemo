# DTCG Writer Options

- [`DtcgWriterConfig`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md)

The design system name (the resolver file name and its `name`) is read from
`theemo.name` in your `package.json`. If it is empty, the writer falls back to
`theemo` and prints how to set it.

## `directory`

- **Type**: [`string`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#directory)
- **Default**: `tokens`

Output directory the DTCG files are written to.

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        directory: 'dtcg'
      })
    }
  }
});
```

## `resolverFile`

- **Type**: [`string`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#resolverfile)
- **Default**: `${name}.resolver.json`

Resolver file name, relative to [`directory`](#directory). `name` is the design
system name read from `package.json`.

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        resolverFile: 'design.resolver.json'
      })
    }
  }
});
```

## `writeResolver`

- **Type**: [`boolean`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#writeresolver)
- **Default**: `true`

Write a resolver file at all. Turn it off to emit only the token and modifier
context files.

## `schema`

- **Type**: [`boolean`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#schema)
- **Default**: `true`

Add `$schema` references to the written files.

## `setForToken()`

- **Type**: [`DtcgWriterConfig.setForToken`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#setfortoken)
- **Default**: `base`

The resolver set a token belongs to. Receives the token and returns the set name.

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

import type { Token } from '@theemo/tokens';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        setForToken(token: Token) {
          return token.name.startsWith('brand.') ? 'brand' : 'base';
        }
      })
    }
  }
});
```

## `fileForToken()`

- **Type**: [`DtcgWriterConfig.fileForToken`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#filefortoken)
- **Default**: the first name segment

File (no extension) a token is written to, relative to the set.

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

import type { Token } from '@theemo/tokens';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        fileForToken(token: Token) {
          return token.name.split('.')[0];
        }
      })
    }
  }
});
```

## `pathForToken()`

- **Type**: [`DtcgWriterConfig.pathForToken`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#pathfortoken)
- **Default**: the dotted name split

Path within the file for a token, as an array of segments.

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

import type { Token } from '@theemo/tokens';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        pathForToken(token: Token) {
          return token.name.split('.');
        }
      })
    }
  }
});
```

## `getModifier()`

- **Type**: [`DtcgWriterConfig.getModifier`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#getmodifier)
- **Default**:
  [`getModifier()`](../../api/@theemo/dtcg/functions/getModifier.md)
- **Related**: [Constraints onto modifiers](../../sync/dtcg/writer.md#constraints-onto-modifiers)

Where a constrained value is written, as a
[`DtcgModifierContext`](../../api/@theemo/dtcg/interfaces/DtcgModifierContext.md)
of `modifier` and `context`. By default a value constrained by a single feature
is written to a modifier named after that feature, using the feature value as the
context, and a value constrained by `scope` alone is written to the `scope`
modifier. Values the resolver cannot express (a scope combined with features, or
several features at once) have no modifier equivalent, so the writer skips them
with a warning. Return `undefined` from a custom `getModifier()` to skip a value.

Override it to route values differently, for example to fold a density feature
into the theme modifier:

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        getModifier(constraint) {
          const scheme = constraint.features?.['color-scheme'];
          const density = constraint.features?.density;

          if (scheme) {
            return { modifier: 'theme', context: density ? `${scheme}-${density}` : scheme };
          }
        }
      })
    }
  }
});
```

## `dataForToken()`

- **Type**: [`DtcgWriterConfig.dataForToken`](../../api/@theemo/dtcg/interfaces/DtcgWriterConfig.md#datafortoken)
- **Default**: `{}`

Extra properties merged directly into the token object, the same way the Style
Dictionary writer does it. The returned object is not scoped under
`$extensions`, it is spread onto the token alongside `$value` and `$type`.

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

import type { Token } from '@theemo/tokens';

interface CustomToken extends Token {
  figmaName?: string;
}

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        dataForToken(token: CustomToken) {
          return {
            figmaName: token.figmaName
          };
        }
      })
    }
  }
});
```
