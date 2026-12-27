import { THEEMO_EXTENSION } from '@theemo/tokens';

import { set } from '../utils.js';
import { RESOLVER_NAMESPACE } from './parser.js';

import type { DtcgResolverDocument } from './resolver.js';
import type { PreprocessedTokens } from 'style-dictionary';
import type { DesignTokens, Preprocessor } from 'style-dictionary/types';

interface ComputedValue {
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

const authoredEntry = (token: Record<string, unknown>): ComputedValue => {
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

const entryKey = (entry: ComputedValue | undefined): string =>
  entry ? JSON.stringify([entry.value, entry.transforms]) : '\u0000';

// option names of a modifier, taken from the resolver document when it
// declares them, otherwise from the modifier files seen by the parser
const optionNames = (
  document: DtcgResolverDocument | undefined,
  modifier: string,
  fileNames: string[]
): string[] => {
  const declared = document?.modifiers?.[modifier]?.contexts;

  return declared ? Object.keys(declared) : fileNames;
};

const defaultOption = (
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
 * Preprocessor hook registered as `theemo/token-interpreter`, this is the
 * source of every constrained value that this package interprets from a DTCG
 * resolver document.
 *
 * Turns the namespaced modifier contexts of `theemo/dtcg/resolver` into
 * constrained values on the base tokens: `$value` becomes an array of
 * `{ value, transforms?, features: { [modifier]: option } }` entries, one per
 * modifier option. This is the same shape theemo uses for its own constrained
 * values, so the filters (`isConstrainedToken`, `matchesConstraints`) and
 * transforms (`attribute/constraints`, `value/resolve-constraint`,
 * `color/css/light-dark`) work on it. Feature and option names are taken from
 * the resolver document verbatim, no interpretation happens here, that is the
 * job of the platform `constraints` declaration at build time, where the
 * output's feature values are known.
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
 *   preprocessors: ['theemo/token-interpreter', 'theemo/token']
 * };
 * ```
 *
 * @see {@link dtcgResolver | Reads the resolver document and lists the files}
 * @see {@link dtcgParser | Routes those files into this preprocessor}
 * @see {@link https://styledictionary.com/reference/hooks/preprocessors/ | Style Dictionary: Preprocessor}
 * @see {@link https://theemo.io/design-tokens/internals#constrained-values | Constrained values}
 */
export const theemoTokenInterpreter: Preprocessor = {
  name: 'theemo/token-interpreter',
  preprocessor: (dictionary: PreprocessedTokens) => {
    const namespace = (dictionary as Record<string, unknown>)[RESOLVER_NAMESPACE] as
      | {
          $document?: DtcgResolverDocument;
          $modifiers?: Record<string, Record<string, DesignTokens>>;
        }
      | undefined;

    if (!namespace) {
      return dictionary;
    }

    // oxlint-disable-next-line no-dynamic-delete -- fixed hook namespace
    delete (dictionary as Record<string, unknown>)[RESOLVER_NAMESPACE];

    const document = namespace.$document;
    const modifiers = namespace.$modifiers ?? {};

    // modifier -> option -> authored entries by token id, plus the modifier
    // order of the document for value precedence
    const overrides: Record<string, Record<string, Record<string, ComputedValue | undefined>>> = {};
    const modifierOrder: string[] = [];
    // every option file seen per modifier, even when a token is not declared
    // within it, those options still get entries falling back to the base
    const fileOptionNames: Record<string, string[]> = {};
    // token type per id, only used to type tokens that must be seeded, taken
    // from the first option file that mentions them
    const tokenTypes: Record<string, string | undefined> = {};

    for (const [modifier, byOption] of Object.entries(modifiers)) {
      modifierOrder.push(modifier);
      fileOptionNames[modifier] = Object.keys(byOption);

      for (const [option, tree] of Object.entries(byOption)) {
        walkTokens(tree, [], (tokenPath, token, type) => {
          const id = tokenPath.join('.');

          overrides[id] ??= {};
          overrides[id][modifier] ??= {};
          overrides[id][modifier][option] = authoredEntry(token);
          tokenTypes[id] ??= type;
        });
      }
    }

    for (const [id, byModifier] of Object.entries(overrides)) {
      const tokenPath = id.split('.');
      const token = findToken(dictionary, tokenPath);

      // tokens declared only in modifier files get their base token seeded
      // from the default option values, so they land in the output
      if (!token) {
        const [modifier, options] = Object.entries(byModifier)[0];
        const names = optionNames(document, modifier, fileOptionNames[modifier] ?? []);
        const seed =
          options[defaultOption(document, modifier, names)] ??
          Object.values(options).find((each) => each !== undefined);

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
          optionNames(document, modifier, fileOptionNames[modifier] ?? []).some(
            (name) => entryKey(byModifier[modifier][name]) !== entryKey(base)
          )
      );

      if (varied.length === 0) {
        continue;
      }

      const combos = product(
        varied.map((modifier) => ({
          modifier,
          names: optionNames(document, modifier, fileOptionNames[modifier] ?? [])
        }))
      );
      const entries: (ComputedValue & { features: Record<string, string> })[] = [];
      const seen = new Set<string>();

      for (const combo of combos) {
        const featureTags: Record<string, string> = {};
        let entry: ComputedValue = base;

        for (const modifier of varied) {
          const option = combo[modifier];
          const declared = byModifier[modifier][option];

          featureTags[modifier] = option;

          if (declared) {
            entry = declared;
          }
        }

        const composed = {
          value: entry.value,
          ...(entry.transforms ? { transforms: entry.transforms } : {}),
          features: featureTags
        };
        const signature = JSON.stringify(composed);

        if (!seen.has(signature)) {
          seen.add(signature);
          entries.push(composed);
        }
      }

      target.$value = entries;
    }

    // DTCG stores transforms in $extensions for plain values, the constrained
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
