# Debug

`sync` can record everything it does to your tokens and show it in a browser
UI. It answers questions like:

- What tokens did the Figma reader find in styles, in text nodes, in variables?
- What was the original value of a token and how did each config callback
  change it?
- Which tokens were filtered out and by which `filterToken()` call?
- Which file did the DTCG writer put a token into, and which value landed
  there?
- ... and more

## Setup

Set `debug: true` in your sync config, or pass `--debug` on the command line:

```js [theemo.config.js]
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    debug: true,
    reader: {
      /* ... */
    },
    writer: {
      /* ... */
    }
  }
});
```

```sh [terminal]
theemo sync --debug
```

`theemo sync` then runs once and opens the debug UI. The process keeps running,
the UI has a **Run sync** button, so you can change your Figma file or your
token sources and trigger further syncs from the browser. Each trigger shows up
as a new run.

While a debug session runs, the CLI also watches your `theemo.config.js`.
Saving it reloads the config (cache-busted, `.env` re-read) and records a new
run with the changed callbacks, no restart needed. A config that fails to
load keeps the last known one in use and shows the error as a banner in the
UI and inside the run config drawer. Local imports of the config file are not
watched, restart the command for those.

When a Chromium browser is running (Chrome, Edge, Brave, Vivaldi,
Chromium — first one found), the UI opens there and restarts
reuse its tab: an already-open tab is focused and reloaded instead of adding
another one. The first time, macOS may ask permission to control the browser.
With no Chromium browser running, the system default gets a new tab.

`BROWSER` overrides this with: `BROWSER=none` never
opens a browser, `BROWSER=firefox` (or any app name) forces that browser and
skips tab reuse, `BROWSER=open` uses the system default, and a path ending in
`.js`, `.mjs`, `.cjs`, `.ts` or `.sh` runs that script with the URL as its
last argument. `BROWSER_ARGS` passes arguments to the forced browser.

Use `THEEMO_DEBUG_PORT` to pick another port and `THEEMO_DEBUG_OPEN=0` to
prevent opening the browser.

## Pipeline View

The pipeline view is ordered by phase (Read, Lex, Write). Inside each phase
the steps are grouped by tool.

Only steps that handled tokens appear. A step shows up when treating a token, so
a parser that found no styles, or a lexer stage without its callback, never
clutters the pipeline.

Selecting a step explains its phase,
and **the config hooks it executes, each marked `user` or `default`** and the
tokens it altered.
Selecting a token row in the changes table opens a side panel with:

- for a created token: the source (what it was read from, with the ids and
  config behind it) - shown only where the token entered the pipeline
- the **entire token object as it stands right after that step**
- the field level changes the step made to it (`$value: "#00ff00" →
  "#00FF00"`)
- the **config hooks that ran for this token, with their return values**
- a link to the full token history

## Token View

A token's journey as overview on the top:

1. Sources it was read from
2. Token itself with its properties
3. Locations it was written to

A constrained token shows its base file and
one entry per modifier context. A removed token marks the middle node and
ends with "never written" on the right.

The **Read pipeline** is the linear history: every read and lex step that
touched the token, in order, terminated by the **Properties** table: every
property of the token, latest value wins, each row linking to the step that
set it.

The **Write pipeline** showe the locations and alterations a token was written
to. One token can be written to several places, so it shows a branch
per target tool with. A token filtered out during read or lex terminates the
read pipeline with a `removed` marker, and the write pane states no writer ever
received it.

Each step always shows:

- what happened, and a created/removed/unchanged marker
- the config hooks that ran, marked user or default, with their return values
- the field level diff
- the source (creation only) or context details
- before and after snapshots

## Debug your own Tool

Tools can annotate the steps they take, using the API from `@theemo/sync`.
Annotations are free when no debug run is active, so there is nothing to turn
off.

Create one debug per tool at module scope, a `debug.ts` file inside the tool
is a good home for it. The namespace prefixes every step id it records, the
tool name groups those steps in the pipeline and the phase places them:

```ts [my-tool/debug.ts]
import { createTokenDebug } from '@theemo/sync';

export const debugToken = createTokenDebug('my-tool', {
  tool: 'My tool',
  phase: 'read'
});
```

Annotate the places where a config callback or a parsing decision handles
tokens: `debugToken({ step: 'transform' })` records the step as
`my-tool:transform`. Give the first annotation a `stepLabel` that describes
the step, and pass `hooks` with the name of each config callback that ran,
whether it is `user` or `default`, and what it returned. That is what the UI
shows as the explanation of a step.

```ts [my-tool/my-reader.ts]
import { debugToken } from './debug.js';
import type { ReaderTool } from '@theemo/sync';

export function myReader(config: MyConfig): ReaderTool {
  const hasNameHook = config.getName !== undefined;

  return {
    name: 'my-tool',
    async read() {
      const tokens = load(config);

      for (const token of tokens) {
        const before = { ...token };

        token.$value = applyMyTransform(token);

        debugToken({
          name: token.name,
          step: 'transform',
          stepLabel: 'Transform values with the tool transform',
          label: `${token.name} came from ${token.sourceId}, value transformed`,
          before,
          after: token,
          hooks: [
            {
              hook: 'config.transform',
              origin: config.transform ? 'user' : 'default',
              returns: token.$value
            },
            ...(hasNameHook
              ? [{ hook: 'config.getName', origin: 'user' as const, returns: token.name }]
              : [])
          ]
        });
      }

      return tokens;
    }
  };
}
```

Things to know about `debugToken()`:

- Annotations where `before` and `after` are identical are dropped. Annotate
  every token unconditionally in every branch. A step appears the first time a
  token is annotated at it, steps where nothing ever happens are never created.
- Pass `stepLabel` to describe the step itself, `label` to describe what
  happened to this token at the step. The debug's `tool` groups the step in
  the pipeline UI, and `hooks` given on a token annotation also register
  the hook on the step.
- `before` defaults to the last state recorded for that token, so passing only
  `after` is enough when you build a token up in one place.
- The entire token object is recorded, custom properties included. Use `details`
  for your annotations to that change.
- `hooks` entries with a `returns` value are listed with that value in the
  panel; for hooks whose return is the new token state, omit `returns`.
- Annotating a token with `removed: true` marks it as gone from the pipeline,
  which is how a filtered token shows up in the UI.
- Writer tools should pass `location` (eg. the file the token was written to) on
  every write annotation, the token flow chart shows one node per `tool +
  location`.
