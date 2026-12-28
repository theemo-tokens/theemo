import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { defineConfig, Logger, parse } from '@terrazzo/parser';

import { THEEMO_EXTENSION } from '@theemo/tokens';

import type { TokenNormalized } from '@terrazzo/parser';
import type { DesignTokens, Parser } from 'style-dictionary/types';

const RESOLVER_FILE = /\.resolver\.json$/u;
const SUFFIX = '.resolver.json';

type Token = TokenNormalized;
type Permutation = Record<string, string>;

/** Un-normalized DTCG value, so references and unit objects survive */
function rawValue(token: Token): unknown {
  return (token.originalValue as { $value?: unknown } | undefined)?.$value ?? token.$value;
}

function transforms(token: Token): Record<string, number> | undefined {
  return (
    token.$extensions?.[THEEMO_EXTENSION] as { transforms?: Record<string, number> } | undefined
  )?.transforms;
}

/** What a token resolves to in one permutation, absent tokens stay distinct */
function identity(token: Token | undefined): string {
  return token ? JSON.stringify([rawValue(token), transforms(token)]) : '"@theemo/dtcg/absent"';
}

/**
 * Modifiers a token depends on, dropping earlier ones a later one masks so only
 * the effective modifier stays.
 */
function dependencies(permutations: Permutation[], keys: string[], modifiers: string[]): string[] {
  // true when the subset fully explains the values: no two permutations share a
  // projection yet resolve differently
  const determines = (subset: string[]): boolean => {
    const seen = new Map<string, string>();

    return permutations.every((permutation, index) => {
      const key = JSON.stringify(subset.map((m) => [m, permutation[m]]));
      const previous = seen.get(key);

      seen.set(key, keys[index]);

      return previous === undefined || previous === keys[index];
    });
  };

  let kept = [...modifiers];

  for (const modifier of modifiers) {
    const subset = kept.filter((name) => name !== modifier);

    if (determines(subset)) {
      kept = subset;
    }
  }

  return kept;
}

/** Nest a token under the object its dot-separated id describes */
function assign(target: Record<string, unknown>, id: string, token: unknown): void {
  const keys = id.split('.');
  const last = keys.pop() as string;
  let node = target;

  for (const key of keys) {
    node = (node[key] ??= {}) as Record<string, unknown>;
  }

  node[last] = token;
}

/**
 * Style dictionary parser that reads a DTCG resolver document through
 * `@terrazzo/parser`.
 *
 * @see {@link registerTheemo | `registerTheemo()`}
 * @see {@link dtcgResolver}
 * @see {@link https://styledictionary.com/reference/hooks/parsers/ | Style Dictionary: Parsers}
 */
export const dtcgParser: Parser = {
  name: 'theemo/dtcg/parser',
  pattern: RESOLVER_FILE,
  parser: async ({ contents, filePath = '' }): Promise<DesignTokens> => {
    const document = JSON.parse(contents) as Record<string, unknown> | null;

    if (typeof document?.version !== 'string' || !Array.isArray(document.resolutionOrder)) {
      throw new TypeError(`${filePath} is not a DTCG resolver document`);
    }

    const logger = new Logger({ level: 'silent' });
    const filename = pathToFileURL(path.resolve(filePath));
    const { resolver } = await parse(
      { filename, src: contents },
      {
        config: defineConfig({}, { cwd: new URL('.', filename), logger }),
        logger,
        skipLint: true
      }
    );

    const modifiers = resolver.source.resolutionOrder
      .filter((source) => source.type === 'modifier')
      .map((source) => source.name);
    const permutations = (resolver.listPermutations?.() ?? [
      resolver.inputDefault
    ]) as Permutation[];
    const resolved = permutations.map(
      (permutation) =>
        resolver.apply(permutation, { resolveAliases: false }) as Record<string, Token | undefined>
    );

    const result: Record<string, unknown> = {};
    const ids = new Set(resolved.flatMap((tokens) => Object.keys(tokens)));

    for (const id of ids) {
      const tokens = resolved.map((set) => set[id]);
      const deps = dependencies(
        permutations,
        tokens.map((token) => identity(token)),
        modifiers
      );
      const source = tokens.find((token): token is Token => token !== undefined);

      if (!source) {
        continue;
      }

      // nothing varies it: scalar, $extensions kept for the interpreter
      if (deps.length === 0) {
        assign(result, id, {
          $type: source.$type,
          $value: rawValue(source),
          ...(source.$extensions === undefined ? {} : { $extensions: source.$extensions })
        });

        continue;
      }

      const entries = new Map<string, unknown>();

      for (const [index, token] of tokens.entries()) {
        if (token) {
          const features = Object.fromEntries(deps.map((m) => [m, permutations[index][m]]));
          const key = JSON.stringify(features);

          if (!entries.has(key)) {
            const transform = transforms(token);

            entries.set(key, {
              value: rawValue(token),
              ...(transform === undefined ? {} : { transforms: transform }),
              features
            });
          }
        }
      }

      assign(result, id, { $type: source.$type, $value: [...entries.values()] });
    }

    return result as DesignTokens;
  }
};

/**
 * Style dictionary source for a DTCG resolver document. Returns only the
 * resolver file itself, the documents it references are read while parsing.
 *
 * @param file the resolver document, e.g. `dtcg/super-theemo.resolver.json`
 * @see {@link dtcgParser}
 */
export function dtcgResolver(file: string): string[] {
  const resolved = path.resolve(file);

  if (!resolved.endsWith(SUFFIX)) {
    throw new Error(`${file} must end with ${SUFFIX}`);
  }

  if (!fs.existsSync(resolved)) {
    throw new Error(`${file} does not exist`);
  }

  return [resolved];
}
