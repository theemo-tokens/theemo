# Theemo Guidelines

Theemo is research based, see [design tokens](./design-tokens.md) with the
published result. As such, the understanding Theemo has even exceeds what the
[DTCG](./dtcg-theemo.md) specification includes. This article explains how this
knowledge is used to design Theemo.

## Interpretation

What tokens mean to you is totally up to you. Unlike many other tools, Theemo
doesn't enforce any token interpretation. Other tools usually connect an interpretation to a
certain technical implementation, which is always a wrong approach.

Theemo cannot guess what tokens mean to you, thus Theemo provides configuration
to express this interpretation to Theemo.
For example, when syncing tokens from Figma, which modes do you want to consider
for the export? When using the DTCG resolver what do Sets mean to you? A
collection to turn on and off for syncing or is that Set a scope constraint?

### Applying Interpretation

During [Sync](./sync.md) each [reader](./sync/reader.md) and
[writer](./sync/writer.md) provide tool specific configuration to interpret
tokens and the [lexer](./sync/lexer.md) is the universal location.

For [building CSS](./theming/build.md) Theemo has extensions for [Style
Dictionary](./theming/build/style-dictionary.md) and
[Terrazzo](./theming/build/terrazzo.md) that start with an
[interpreter](./theming/build/constraints.md#interpreter) to gather all token
knowledge in one place for filtering or transformation.

## Filtering

Filtering plays an important role when passing tokens through the pipeline and
are a [vital
heartbeat](./design-tokens/internals.md#the-heartbeat-of-token-translation-toolchain).
As research shows there are a [lot of attributes](./design-tokens/internals.md)
to filter on.

Theemos important filters are:

- [`isComputedValue()`](./api/@theemo/tokens/functions/isComputedValue.md)
- [`isConstrainedValue()`](./api/@theemo/tokens/functions/isConstrainedValue.md)
- [`matchesConstrainedValue()`](./api/@theemo/tokens/functions/matchesConstrainedValue.md)

### Your Data

During [Sync](./sync.md) you have the chance to add any arbitrary data onto a
token that is meaningful to you (for example, a
[tier](./design-tokens/internals.md#tiers--levels) or denote a token is
private). When passing tokens through the pipeline these attributes can be
stored and of course filtered on.

### Applying Filters

During [Sync](./sync.md) each [reader](./sync/reader.md) offers different
capabilities to filter tokens specific to a tool and the
[lexer](./sync/lexer.md) acts as universal layer to use for that purpose.

For [building CSS](./theming/build.md) Theemo has extensions for [Style
Dictionary](./theming/build/style-dictionary.md) and
[Terrazzo](./theming/build/terrazzo.md) to use these filters.
