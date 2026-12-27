# Theemo & DTCG

The [Design Token W3C Community Group (DTCG)](https://www.designtokens.org) is
standardizing design token exchange. The group released the
[Design Tokens Technical Reports
2025.10](https://www.designtokens.org/tr/2025.10/) specification, that Theemo is
build upon with and makes additions where needed. As
a result, Theemo uses a different language to denote added semantics. The table
below explains how DTCG spec is implemented in Theemo.

## DTCG Format Module ([Spec](https://www.designtokens.org/tr/2025.10/format/))

Theemo supports the spec as is with an extension `io.theemo` that stores
transforms for a token value.

## DTCG Resolver Module ([Spec](https://www.designtokens.org/tr/2025.10/resolver))

[Modifier](https://www.designtokens.org/tr/2025.10/resolver/#modifiers)

: [Feature](./design-tokens/features.md) with more semantics. Browser features are
understood by [building a theemo theme](./theming/theme-spec.md)

[Set](https://www.designtokens.org/tr/2025.10/resolver/#sets)

: Sets are a collection of tokens, a selection of these sets can form a theme.
You configure readers in [sync](./sync.md) to pick only the tokens that apply
for your theme.

: Sets can also be interpreted as [scopes](./design-tokens/theming.md#scopes).
You can configure this in the readers for [sync](./sync.md).

[Input](https://www.designtokens.org/tr/2025.10/resolver/#inputs)

: Basically _one_ filter mechanism. However, the spec is very opinionated and rigid
on what it allows an _input_ to filter for. Based on Theemo's research,
filtering tokens happens on many, many attributes. Theemo provides a very
advanced [filtering](./guidelines.md#filtering) system with integrations into
many tools.

Resolver / [Resolution Order](https://www.designtokens.org/tr/2025.10/resolver/#resolution-order)

: Upon reading tokens in the way the spec defines, Theemo runs an
[interpretation](./guidelines.md#interpretation) step to gather all knowledge
about a token in a central place for [advanced
processing](./theming//build.md#supported-css-features) that otherwise wouldn't be possible.
