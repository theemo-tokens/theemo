# DTCG Writer

The writer takes your token collection and writes it to disk as DTCG files, plus
a resolver that describes sets and modifiers.

To start use `dtcgWriter()` from `@theemo/dtcg`. Here is a basic config as
template:

```ts [theemo.config.js]
import { dtcgWriter } from '@theemo/dtcg';
import { defineConfig } from '@theemo/cli';

export default defineConfig({
  sync: {
    writer: {
      targets: dtcgWriter({
        directory: 'tokens'
      })
    }
  }
});
```

## Output layout

Given a token `intent.action.background` constrained by the `color-scheme`
feature, the writer produces:

```txt
dtcg/
  intent.tokens.json                 # the base value (first constrained entry)
  modifiers/color-scheme/light.tokens.json
  modifiers/color-scheme/dark.tokens.json
  theemo.resolver.json               # sets + modifiers
```

Every file follows the [format module](https://www.designtokens.org/tr/2025.10/format/),
and the resolver follows the [resolver module](https://www.designtokens.org/tr/2025.10/resolver/).
The modifier context files are the single source of truth for feature
constraints: the base token repeats the first entry's value (so set files stay
usable on their own), but carries no constraint data itself.

## Transforms

Computed values (`{ value, transforms }`) are the one theemo concept which needs
an extension slot, as the spec has no notion of derived values. The transforms
are written to `$extensions["io.theemo"].transforms`, on the token for a plain
value and on the entry inside the context file for a constrained one.

## Configuration

The design system name (the resolver file name and its `name`) is read from
`theemo.name` in your `package.json`. If it is empty, the writer falls back to
`theemo` and prints how to set it.

Customize where and how tokens are written. Full types, defaults and examples
live in the [DTCG Writer Options](../../config/sync/dtcg-writer.md):

- [`directory`](../../config/sync/dtcg-writer.md#directory)
- [`resolverFile`](../../config/sync/dtcg-writer.md#resolverfile)
- [`writeResolver`](../../config/sync/dtcg-writer.md#writeresolver)
- [`schema`](../../config/sync/dtcg-writer.md#schema)
- [`setForToken()`](../../config/sync/dtcg-writer.md#setfortoken)
- [`fileForToken()`](../../config/sync/dtcg-writer.md#filefortoken)
- [`pathForToken()`](../../config/sync/dtcg-writer.md#pathfortoken)
- [`getModifier()`](../../config/sync/dtcg-writer.md#getmodifier)
- [`dataForToken()`](../../config/sync/dtcg-writer.md#datafortoken)

## Constraints onto modifiers

By default a constrained value with a single feature is written to a modifier
named after that feature, using the feature value as the context. So a value
constrained by `{ 'color-scheme': 'dark' }` lands in
`modifiers/color-scheme/dark.tokens.json`.

A value constrained by `scope` alone goes to a `scope` modifier, which the reader
maps back onto a scope constraint. Values the resolver cannot express - a scope
combined with features, or several features at once - have no modifier equivalent,
so the writer skips them with a warning.

Override
[`getModifier()`](../../config/sync/dtcg-writer.md#getmodifier) to route values
differently, for example to fold a density feature into the theme modifier.
