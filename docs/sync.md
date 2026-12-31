# Sync

Sync tokens from one tool to another, from multiple sources to multiple targets.

```mermaid
flowchart LR

    Source1["Source 1"] --> Sync
    Source2["Source 2"] --> Sync
    Source3["Source ..."] --> Sync

    Sync --> Target1["Target 1"]
    Sync --> Target2["Target 2"]
    Sync --> Target3["Target ..."]
```

For example from your [design
tool](https://www.designtokens.org/glossary/#design-tool) to your [token
translation
tool](https://www.designtokens.org/glossary/#design-token-translation-tool):

```mermaid
flowchart LR

    Figma --> Sync --> DTCGWriter["DTCG"]
    DTCGReader["DTCG"] --> Sync

    click Figma "./sync/figma/reader"
    click DTCGReader "./sync/dtcg/reader"
    click DTCGWriter "./sync/dtcg/writer"
```

## Architecture

This process is split into three steps:

```mermaid
flowchart LR
    subgraph Reader [ ]
        RunReader[Reader] --> DescReader[Reads and parses your tokens]
    end

    subgraph Lexer [ ]
        RunLexer[Lexer] --> DescLexer[Understands your tokens]
    end

    subgraph Writer [ ]
        RunWriter[Writer] --> DescWriter[Writes them to disc]
    end

    Reader --> Lexer --> Writer

    classDef text stroke-width:0,fill:transparent
    class DescReader,DescLexer,DescWriter text
    click RunReader "./sync/reader"
    click RunWriter "./sync/writer"
    click RunLexer "./sync/lexer"
```

- [Reader](./sync/reader.md) - Reads the tokens read from your source and parses
  them into a unified format
- [Lexer](./sync/lexer.md) - Understands the tokens your way
- [Writer](./sync/writer.md) - Writes them to disc according to your generated
  knowledge in the format of your preferred token translation tool
- [Debug](./sync/debug.md) - Inspect each step in the browser and see what
  happened to every token

Theemo has support for a [Figma Reader](./sync/figma/reader.md) and a [DTCG
Reader](./sync/dtcg/reader.md), and writes tokens as [DTCG
files](./sync/dtcg/writer.md) (the
[Design Tokens Format Module](https://www.designtokens.org/tr/2025.10/)). Thanks
to its pluggable architecture, you can [write your own
reader](./sync/reader.md#write-your-own-reader-plugin) or [write your own
writer](./sync/writer.md#write-your-own-writer-plugin) plugins.

## Setup

To get you started, install these packages:

```sh
pnpm add -D @theemo/cli @theemo/sync @theemo/figma @theemo/dtcg
```

Create a config file `theemo.config.mjs`, and start with this template. You'll
find further configuration in the respective readers and writers that you use.

```js [theemo.config.js]
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    // ...
  }
});
```

To run it, place it as a `script` in your `package.json`:

```json [package.json]
{
  "scripts": {
    "sync": "theemo sync"
  }
}
```

Now you can run it with:

```sh
pnpm sync
```
