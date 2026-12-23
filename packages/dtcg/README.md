# `@theemo/dtcg`

Sync adapter for [DTCG](https://www.designtokens.org/tr/2025.10/), the Design
Tokens Format Module. It reads and writes tokens as spec compliant `.tokens.json`
files, expressing theming through the DTCG resolver (`sets` and `modifiers`).

The DTCG writer is the successor to `@theemo/style-dictionary` as the sync
writer. Files are produced and validated with
[`@terrazzo/parser`](https://terrazzo.app).

## Installation

```sh
pnpm add -D @theemo/dtcg
```

## Usage

```ts [theemo.config.js]
import { defineConfig } from '@theemo/cli';
import { dtcgReader, dtcgWriter } from '@theemo/dtcg';

export default defineConfig({
  sync: {
    reader: {
      sources: dtcgReader({ files: 'dtcg/**/*.json' })
    },
    writer: {
      targets: dtcgWriter({ directory: 'dtcg' })
    }
  }
});
```

## Documentation

- [DTCG Overview](https://theemo.io/sync/dtcg/overview)
- [DTCG Reader](https://theemo.io/sync/dtcg/reader)
- [DTCG Writer](https://theemo.io/sync/dtcg/writer)
