import { THEEMO_EXTENSION } from '@theemo/tokens';

import { set } from '../utils.js';
import { CONTEXT_NAMESPACE } from './parser.js';

import type { DtcgResolverDocument } from './resolver.js';
import type { PreprocessedTokens } from 'style-dictionary';
import type { DesignTokens, Preprocessor } from 'style-dictionary/types';

interface ContextEntry {
  value: unknown;
  transforms?: Record<string, number>;
}

const walkTokens = (
  node: unknown,
  tokenPath: string[],
  visit: (path: string[], token: Record<string, unknown>, type: string | undefined) => void,
  inheritedType?: string
): void => {
  if (!node || typeof node !== 'object') {
    return;
  }

  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$')) {
      continue;
    }

    if (value && typeof value === 'object') {
      if ('$value' in value) {
        const type =
          ((value as Record<string, unknown>).$type as string | undefined) ?? inheritedType;

        visit([...tokenPath, key], value as Record<string, unknown>, type);
      } else {
        // groups may declare $type, which applies to their whole subtree
        walkTokens(
          value,
          [...tokenPath, key],
          visit,
          ((value as Record<string, unknown>).$type as string | undefined) ?? inheritedType
        );
      }
    }
  }
};

const authoredEntry = (token: Record<string, unknown>): ContextEntry => {
  const extensions = token.$extensions as Record<string, unknown> | undefined;
  const theemo = extensions?.[THEEMO_EXTENSION] as Record<string, unknown> | undefined;
  const raw = token.$value;

  // values from tokens/ files already carry the computed shape
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && 'transforms' in raw) {
    const computed = raw as { value: unknown; transforms: Record<string, number> };

    return {
      value: computed.value,
      transforms: computed.transforms
    };
  }

  return {
    value: raw,
    transforms: theemo?.transforms as Record<string, number> | undefined
  };
};

const entryKey = (entry: ContextEntry | undefined): string =>
  entry ? JSON.stringify([entry.value, entry.transforms]) : '\u0000';

const contextNames = (
  document: DtcgResolverDocument | undefined,
  modifier: string,
  fileNames: string[]
): string[] => {
  const declared = document?.modifiers?.[modifier]?.contexts;

  return declared ? Object.keys(declared) : fileNames;
};

const defaultContext = (
  document: DtcgResolverDocument | undefined,
  modifier: string,
  names: string[]
): string => document?.modifiers?.[modifier]?.default ?? names[0];

const product = (lists: { modifier: string; names: string[] }[]): Record<string, string>[] => {
  let combos: Record<string, string>[] = [{}];

  for (const { modifier, names } of lists) {
    combos = combos.flatMap((combo) => names.map((name) => ({ ...combo, [modifier]: name })));
  }

  return combos;
};

function findToken(
  dictionary: PreprocessedTokens,
  tokenPath: string[]
): Record<string, unknown> | undefined {
  let node = dictionary as Record<string, unknown>;

  for (const segment of tokenPath) {
    if (!node[segment] || typeof node[segment] !== 'object') {
      return void 0;
    }

    node = node[segment] as Record<string, unknown>;
  }

  return '$value' in node ? node : void 0;
}

/**
 * Preprocessor hook registered as `theemo/dtcg/interpreter`, this is the
 * source of every contextual value in this package.
 *
 * Turns the namespaced modifier contexts of `theemo/dtcg/resolver` into
 * contextual values on the base tokens: `$value` becomes an array of
 * `{ value, transforms?, contexts: { [modifier]: context } }` entries, one per
 * modifier context. Modifier and context names are taken from the resolver
 * document verbatim, no interpretation happens here, that is the job of the
 * filters (`isContextualToken`, `matchesContexts`, `isContextualByPlatform`)
 * and transforms (`attribute/contexts`, `value/resolve-context`,
 * `color/css/light-dark`) at build time, where the output's context is known.
 *
 * Values are only compared, never resolved, references like `{palette.brand}`
 * stay intact within the entries. Style Dictionary resolves references deep
 * inside token properties at transform time, so the entries must be complete
 * before that stage, this is why interpretation happens in a preprocessor.
 *
 * @example
 *
 * Wired up in your style dictionary config:
 *
 * ```js [config.js]
 * import { dtcgResolver } from '@theemo/style-dictionary';
 *
 * export default {
 *   source: dtcgResolver('dtcg/super-theemo.resolver.json'),
 *   parsers: ['theemo/dtcg/resolver'],
 *   preprocessors: ['theemo/dtcg/interpreter', 'theemo/token']
 * };
 * ```
 *
 * @see {@link dtcgResolver | Reads the resolver document and lists the files}
 * @see {@link dtcgParser | Routes those files into this preprocessor}
 * @see {@link https://styledictionary.com/reference/hooks/preprocessors/ | Style Dictionary: Preprocessor}
 */
export const dtcgInterpreter: Preprocessor = {
  name: 'theemo/dtcg/interpreter',
  preprocessor: (dictionary: PreprocessedTokens) => {
    const namespace = (dictionary as Record<string, unknown>)[CONTEXT_NAMESPACE] as
      | {
          $document?: DtcgResolverDocument;
          $contexts?: Record<string, Record<string, DesignTokens>>;
        }
      | undefined;

    if (!namespace) {
      return dictionary;
    }

    // oxlint-disable-next-line no-dynamic-delete -- fixed hook namespace
    delete (dictionary as Record<string, unknown>)[CONTEXT_NAMESPACE];

    const document = namespace.$document;
    const contexts = namespace.$contexts ?? {};

    // modifier -> context -> authored entries by token id, plus the modifier
    // order of the document for value precedence
    const overrides: Record<string, Record<string, Record<string, ContextEntry | undefined>>> = {};
    const modifierOrder: string[] = [];
    // every context file seen per modifier, even when a token is not declared
    // within it, those contexts still get entries falling back to the base
    const fileContextNames: Record<string, string[]> = {};
    // token type per id, only used to type tokens that must be seeded, taken
    // from the first context file that mentions them
    const tokenTypes: Record<string, string | undefined> = {};

    for (const [modifier, byContext] of Object.entries(contexts)) {
      modifierOrder.push(modifier);
      fileContextNames[modifier] = Object.keys(byContext);

      for (const [context, tree] of Object.entries(byContext)) {
        walkTokens(tree, [], (tokenPath, token, type) => {
          const id = tokenPath.join('.');

          overrides[id] ??= {};
          overrides[id][modifier] ??= {};
          overrides[id][modifier][context] = authoredEntry(token);
          tokenTypes[id] ??= type;
        });
      }
    }

    for (const [id, byModifier] of Object.entries(overrides)) {
      const tokenPath = id.split('.');
      const token = findToken(dictionary, tokenPath);

      // tokens declared only in context files get their base token seeded from
      // the default context values, so they land in the output
      if (!token) {
        const [modifier, byContext] = Object.entries(byModifier)[0];
        const names = contextNames(document, modifier, fileContextNames[modifier] ?? []);
        const seed =
          byContext[defaultContext(document, modifier, names)] ??
          Object.values(byContext).find((each) => each !== undefined);

        if (seed) {
          const type = tokenTypes[id];

          set(dictionary, tokenPath, {
            ...(type ? { $type: type } : {}),
            $value: seed.value
          });
        }
      }

      const target = findToken(dictionary, tokenPath);

      if (!target) {
        continue;
      }

      const base = authoredEntry(target);

      const varied = modifierOrder.filter(
        (modifier) =>
          Object.hasOwn(byModifier, modifier) &&
          contextNames(document, modifier, fileContextNames[modifier] ?? []).some(
            (name) => entryKey(byModifier[modifier][name]) !== entryKey(base)
          )
      );

      if (varied.length === 0) {
        continue;
      }

      const combos = product(
        varied.map((modifier) => ({
          modifier,
          names: contextNames(document, modifier, fileContextNames[modifier] ?? [])
        }))
      );
      const entries: (ContextEntry & { contexts: Record<string, string> })[] = [];
      const seen = new Set<string>();

      for (const combo of combos) {
        const contextTags: Record<string, string> = {};
        let entry: ContextEntry = base;

        for (const modifier of varied) {
          const context = combo[modifier];
          const declared = byModifier[modifier][context];

          contextTags[modifier] = context;

          if (declared) {
            entry = declared;
          }
        }

        const composed = {
          value: entry.value,
          ...(entry.transforms ? { transforms: entry.transforms } : {}),
          contexts: contextTags
        };
        const signature = JSON.stringify(composed);

        if (!seen.has(signature)) {
          seen.add(signature);
          entries.push(composed);
        }
      }

      target.$value = entries;
    }

    // DTCG stores transforms in $extensions for plain values, the contextual
    // model carries them on the value itself as { value, transforms }, the
    // shape 'color/transforms' consumes
    walkTokens(dictionary, [], (_tokenPath, token) => {
      const entry = authoredEntry(token);

      if (entry.transforms !== undefined && !Array.isArray(token.$value)) {
        token.$value = { value: entry.value, transforms: entry.transforms };
      }
    });

    return dictionary;
  }
};
