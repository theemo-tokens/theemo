import type { DesignTokens, Parser } from 'style-dictionary/types';

export const RESOLVER_NAMESPACE = 'theemoDtcg';

// oxlint-disable-next-line typescript/no-inferrable-types -- required by isolatedDeclarations
export const MODIFIER_FILE: RegExp =
  /(?:^|[\\/])modifiers[\\/]([^\\/]+)[\\/]([^\\/]+)\.tokens\.json$/u;
// oxlint-disable-next-line typescript/no-inferrable-types -- required by isolatedDeclarations
export const RESOLVER_FILE: RegExp = /\.resolver\.json$/u;

const readTree = (contents: string): Record<string, unknown> => {
  const tree = JSON.parse(contents) as Record<string, unknown>;

  delete tree.$schema;

  return tree;
};

/**
 * Parser hook registered as `theemo/dtcg/resolver`.
 *
 * Style Dictionary merges all `source` files into one tree and the last write
 * on a token path wins, which would let modifier context files silently
 * overwrite base tokens. This parser reroutes those files (and the resolver
 * document itself) into the `theemoDtcg` namespace, where the
 * `theemo/token-interpreter` preprocessor picks them up and folds the modifier
 * contexts into constrained token values.
 *
 * @see {@link dtcgResolver | Lists the files this parser receives}
 * @see {@link https://styledictionary.com/reference/hooks/parsers/ | Style Dictionary: Parsers}
 */
export const dtcgParser: Parser = {
  name: 'theemo/dtcg/resolver',
  pattern: /(?:^|[\\/])modifiers[\\/].+[\\/].+\.tokens\.json$|\.resolver\.json$/u,
  parser: ({ contents, filePath }): DesignTokens => {
    const modifier = filePath ? MODIFIER_FILE.exec(filePath) : undefined;

    if (modifier) {
      const [, featureName, option] = modifier;

      return {
        [RESOLVER_NAMESPACE]: {
          $modifiers: { [featureName]: { [option]: readTree(contents) as DesignTokens } }
        }
      };
    }

    return {
      [RESOLVER_NAMESPACE]: {
        $document: readTree(contents)
      }
    };
  }
};
