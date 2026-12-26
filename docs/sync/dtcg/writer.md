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
        directory: 'dtcg'
      })
    }
  }
});
```

## Output layout

Given a token `intent.action.background` constrained by the `color-scheme`
feature, the writer produces:

```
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
are written to `$extensions["io.theemo"].computed`, on the token for a plain
value and on the entry inside the context file for a constrained one.

## Configuration

The design system name (the resolver file name and its `name`) is read from
`theemo.name` in your `package.json`. If it is empty, the writer falls back to
`theemo` and prints how to set it.

- `directory` - output directory, defaults to `tokens`
- `resolverFile` - resolver file name, defaults to `${name}.resolver.json`
- `writeResolver` - write a resolver at all, defaults to `true`
- `schema` - add `$schema` references to the files, defaults to `true`
- `setForToken(token)` - the resolver set a token belongs to, defaults to `base`
- `fileForToken(token)` - file (no extension) for a token, defaults to the first
  name segment
- `pathForToken(token)` - path within the file, defaults to the dotted name split
- `getModifier(constraint, token)` - where a constrained value is written, see below
- `dataForToken(token)` - extra properties stored in `$extensions["io.theemo"].data`

## Constraints onto modifiers

By default a constrained value with a single feature is written to a modifier
named after that feature, using the feature value as the context. So a value
constrained by `{ 'color-scheme': 'dark' }` lands in
`modifiers/color-scheme/dark.tokens.json`.

Values that the resolver cannot express - a `scope` constraint, or several
features at once - stay on the base token in `$extensions["io.theemo"].constraints`.
The reader restores them, so a write followed by a read keeps them intact.

Override `getModifier()` to route values differently, for example to fold a
density feature into the theme modifier:

```ts
dtcgWriter({
  getModifier(constraint) {
    const scheme = constraint.features?.['color-scheme'];
    const density = constraint.features?.density;

    if (scheme) {
      return { modifier: 'theme', context: density ? `${scheme}-${density}` : scheme };
    }
  }
})
```
