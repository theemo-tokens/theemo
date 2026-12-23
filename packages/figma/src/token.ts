import type { Token, TokenType, TokenValue } from '@theemo/tokens';

import type { File, Node, Style } from './-figma-types.js';
import type { FigmaVariable } from './-figma-variable-types.js';

/**
 * The `FigmaToken` used in the `figmaReader`.
 *
 * Extends the Token from `@theemo/tokens` with additional Figma properties.
 */
export type FigmaToken = Token & {
  /**
   * The extended Figma properties
   */
  figma: {
    /**
     * The file from where the token was sourced
     */
    file: File;

    /**
     * The respective node at which the token was found
     */
    node?: Node;

    /**
     * The related `Style` node the token was found
     */
    style?: Style;

    /**
     * The related `FigmaVariable` the token token was found
     */
    variable?: FigmaVariable;
  };
};

/**
 * Loose token shape used while a token is being parsed.
 *
 * `FigmaToken` pins `$type` and `$value` per token variant, the parsers only
 * know the token type at runtime. The draft keeps everything else identical to
 * `FigmaToken` and widens those two properties back to the open union.
 */
export type FigmaTokenDraft = Omit<FigmaToken, '$type' | '$value'> & {
  $type?: TokenType;
  $value?: TokenValue<TokenType>;
};
