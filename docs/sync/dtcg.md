# DTCG Sync

The DTCG integration reads and writes tokens in the
[Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/),
the DTCG standard file format. Sets and theming are expressed through the
[Resolver module](https://www.designtokens.org/tr/2025.10/resolver/) (`sets` and
`modifiers`).

## Installation

```sh
pnpm add -D @theemo/dtcg
```

## Contents

- [Reader](./reader.md): Read DTCG files (with sets/modifiers) into a token collection
- [Writer](./writer.md): Write a token collection as DTCG files plus a resolver

## Sets and modifiers

The reader and writer agree on a default interpretation of the DTCG resolver so
that common setups work without any configuration.

- A **modifier context** becomes a theemo constrained value (`features`). By
  default `light`/`dark` map onto the `color-scheme` feature, `less`/`more` onto
  `color-contrast`, and `no-preference`/`reduce` onto `motion`. Any other
  modifier maps its name onto a feature with the context as its value.

  Theming is expressed natively through modifiers: the modifier context files
  are the single source of truth for feature-constrained values, nothing is
  duplicated elsewhere.

This mirrors how Figma exports a variable collection that has modes: each mode is
a modifier context. Configure it per token with
[`getConstraints()`](../config/sync/dtcg-reader.md#getconstraints) and
[`getModifier()`](../config/sync/dtcg-writer.md#getmodifier).
