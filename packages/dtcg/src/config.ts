import type { Constraints, ConstrainedValue, Token, TokenType } from '@theemo/tokens';

import type { LogLevel, TokenNormalized } from '@terrazzo/parser';

/**
 * Configuration for DTCG as a `ReaderTool`.
 *
 * The reader interprets sets and modifiers of the
 * [DTCG Resolver module](https://www.designtokens.org/tr/2025.10/resolver/),
 * mapping each modifier context onto theemo constrained values
 * (see [Constrained Values](https://theemo.io/design-tokens/internals)).
 */
export interface DtcgReaderConfig {
  /**
   * The token files to read. Accepts a single glob or an array of globs,
   * resolved relative to the current working directory.
   *
   * A `*.resolver.json` file amongst the sources is automatically picked up.
   * Without a resolver, a directory containing multiple files that share token
   * names is interpreted as a modifier (each file being a context), following
   * how Figma exports variable collections with modes.
   *
   * @defaultValue all JSON files under the `tokens` directory
   */
  files?: string | string[];

  /**
   * Explicit path to a resolver file. When omitted, a `*.resolver.json` file
   * within {@link DtcgReaderConfig.files} is used, if present.
   */
  resolver?: string;

  /**
   * Should this modifier context be considered at all?
   *
   * @defaultValue `true` (every context is considered)
   * @param modifier the modifier name (e.g. `color-scheme`)
   * @param context the context name (e.g. `dark`)
   * @returns `true` when the context should produce a constrained value
   */
  considerContext?: (modifier: string, context: string) => boolean;

  /**
   * The theemo constraints for a given modifier context.
   *
   * @see [Theming](https://theemo.io/design-tokens/theming)
   * @defaultValue {@link getConstraints | `getConstraints()`}
   * @param modifier the modifier name
   * @param context the context name
   * @returns the constraints, or `undefined` to skip the context
   */
  getConstraints?: (modifier: string, context: string) => Constraints | undefined;

  /**
   * Retrieve the theemo token name from a parsed DTCG token.
   *
   * @defaultValue the token id
   * @param token the parsed token
   * @returns the token name
   */
  getNameFromToken?: (token: TokenNormalized) => string;

  /**
   * Add properties relevant for you to the token.
   *
   * @defaultValue `{}`
   * @param token the parsed token
   * @returns an object with properties merged onto the theemo token
   */
  getPropertiesForToken?: (token: TokenNormalized) => Record<string, unknown>;

  /**
   * Skip Terrazzo's linting step.
   *
   * @defaultValue `true`
   */
  skipLint?: boolean;

  /**
   * Logging level of the underlying parser.
   *
   * @defaultValue `'error'`
   */
  logLevel?: LogLevel;
}

/**
 * Identifies the resolver location a constrained value is written to.
 */
export interface DtcgModifierContext {
  /** The modifier name (e.g. `color-scheme`) */
  modifier: string;
  /** The context name (e.g. `dark`) */
  context: string;
}

/**
 * Configuration for DTCG as a `WriterTool`.
 *
 * Tokens with constrained values are written into modifier context files,
 * and a resolver file ties sets and modifiers together. The transforms of
 * computed values are stored unapplied in `$extensions["io.theemo"]`.
 *
 * The design system name (resolver file name and `name` of the resolver) is
 * read from `theemo.name` in the `package.json` of the current working
 * directory, falling back to `theemo`.
 */
export interface DtcgWriterConfig {
  /**
   * The directory to which the tokens are written to.
   *
   * @defaultValue `tokens`
   */
  directory?: string;

  /**
   * The file name of the resolver, relative to
   * {@link DtcgWriterConfig.directory}.
   *
   * Defaults to the design system name plus `.resolver.json`, the name being
   * read from `theemo.name` in `package.json` (fallback `theemo`).
   */
  resolverFile?: string;

  /**
   * Write a resolver file?
   *
   * @defaultValue `true`
   */
  writeResolver?: boolean;

  /**
   * Add the `$schema` references to the written files.
   *
   * @defaultValue `true`
   */
  schema?: boolean;

  /**
   * The set (see DTCG resolver) the token belongs to.
   *
   * @defaultValue `'base'`
   * @param token the Token
   * @returns the set name
   */
  setForToken?: (token: Token) => string;

  /**
   * The file (without extension) for the given token, relative to the set.
   *
   * @defaultValue the first segment of the token name, `tokens` when the name
   * has no segments
   * @param token the Token
   * @returns the file name
   */
  fileForToken?: (token: Token) => string;

  /**
   * The path (the canonical name) of the token within its file.
   *
   * @defaultValue the token name, split on `.`
   * @param token the Token
   * @returns the segments of the name
   */
  pathForToken?: (token: Token) => string[];

  /**
   * The modifier and context a constrained value is written to.
   *
   * Return `undefined` when a value cannot be expressed as a modifier
   * context; it is then skipped with a warning.
   *
   * @defaultValue {@link getModifier | `getModifier()`}
   * @param constraint the constrained value
   * @param token the token the value belongs to
   * @returns modifier and context name, or `undefined`
   */
  getModifier?: (
    constraint: ConstrainedValue<TokenType>,
    token: Token
  ) => DtcgModifierContext | undefined;

  /**
   * Customize the data for a token.
   *
   * The returned object is merged into the token object.
   *
   * @defaultValue `{}`
   * @param token the Token
   * @returns additional properties for a token
   */
  dataForToken?: (token: Token) => Record<string, unknown>;
}

export function defineReaderConfig(config: DtcgReaderConfig): DtcgReaderConfig {
  return config;
}

export function defineWriterConfig(config: DtcgWriterConfig): DtcgWriterConfig {
  return config;
}
