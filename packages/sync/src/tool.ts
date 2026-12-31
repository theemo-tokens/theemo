import type { TokenCollection } from '@theemo/tokens';

/**
 * This is for tools used during the `sync` command to read tokens from most of
 * a the time a design tool.
 *
 * @example
 *
 * Figma may be your tool for reading tokens. This will call the API evalute
 * the response and returns a token collection
 */
export interface ReaderTool {
  /**
   * A short display name of the tool. Debug annotations group their steps
   * with an `owner` that should match this naming (e.g. `dtcg reader`).
   */
  name?: string;

  /**
   * Reads a collection of tokens off the tool
   */
  read(): Promise<TokenCollection>;
}

/**
 * This is for tools used during the `sync` command and writes a named collection of
 * tokens onto the disk in the tools required format.
 *
 * @example
 *
 * Style Dictionary may be your writer tool and knows how to write the `properties/*` files
 */
export interface WriterTool {
  /**
   * A short display name of the tool. Debug annotations group their steps
   * with an `owner` that should match this naming (e.g. `dtcg writer`).
   */
  name?: string;

  /**
   * Writes a named set to the disk in the format of the tool
   *
   * @param tokens tokens to write
   */
  write(tokens: TokenCollection): void;
}
