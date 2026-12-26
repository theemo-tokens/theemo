import { THEEMO_EXTENSION } from '@theemo/tokens';

import { clearAnnotations, annotate } from './context.js';

import type { ContextualEntry, Permutation } from './context.js';
import type { Plugin, TokenNormalized } from '@terrazzo/parser';

const rawValueOf = (token: TokenNormalized): unknown => {
  const original = token.originalValue as { $value?: unknown } | undefined;

  return original?.$value ?? token.$value;
};

const transformsOf = (token: TokenNormalized): Record<string, number> | undefined => {
  const theemo = token.$extensions?.[THEEMO_EXTENSION] as
    | { transforms?: Record<string, number> }
    | undefined;

  return theemo?.transforms;
};

const authored = (token: TokenNormalized | undefined): ContextualEntry | undefined => {
  if (!token) {
    return void 0;
  }

  const transforms = transformsOf(token);

  return {
    value: rawValueOf(token),
    ...(transforms ? { transforms } : {})
  };
};

const key = (entry: ContextualEntry): string => JSON.stringify([entry.value, entry.transforms]);

const product = (lists: { modifier: string; names: string[] }[]): Permutation[] => {
  let combos: Permutation[] = [{}];

  for (const { modifier, names } of lists) {
    combos = combos.flatMap((combo) => names.map((name) => ({ ...combo, [modifier]: name })));
  }

  return combos;
};

/**
 * The theemo preprocessor plugin, place it first in the plugins array.
 *
 * Reads the resolver's modifiers, applies every context (terrazzo's native
 * resolver engine doing the last-wins ordering), and annotates the affected
 * tokens with context entries
 * `[{ value, transforms?, contexts: { [modifier]: context } }]`.
 *
 * The annotations power the filters (`isContextualToken`, `matchesContexts`,
 * `isContextualByPermutation`) and `transformTheemoValue` (the css
 * `transform` callback). Modifier and context names are taken verbatim from
 * the resolver document, no interpretation happens here, that is the job of
 * the permutation the config builds for a given output.
 */
export function theemoInterpreter(): Plugin {
  return {
    name: 'theemo',
    transform({ resolver }) {
      clearAnnotations();

      const modifiers = Object.values(resolver.source.modifiers ?? {});

      if (modifiers.length === 0) {
        return;
      }

      const base = resolver.apply({});
      const applied: Record<string, Record<string, Record<string, TokenNormalized>>> = {};
      const ids = new Set(Object.keys(base));

      for (const modifier of modifiers) {
        applied[modifier.name] = {};

        for (const context of Object.keys(modifier.contexts)) {
          applied[modifier.name][context] = resolver.apply({ [modifier.name]: context });

          for (const id of Object.keys(applied[modifier.name][context])) {
            ids.add(id);
          }
        }
      }

      for (const id of ids) {
        const baseEntry = authored(base[id]);

        const varied = modifiers.filter((modifier) => {
          const entries = Object.keys(modifier.contexts).map((context) =>
            authored(applied[modifier.name][context][id])
          );

          if (entries.every((each) => each === undefined)) {
            return false;
          }

          if (baseEntry === undefined) {
            return true;
          }

          return entries.some((each) => each !== undefined && key(each) !== key(baseEntry));
        });

        if (varied.length === 0) {
          continue;
        }

        const combos = product(
          varied.map((modifier) => ({
            modifier: modifier.name,
            names: Object.keys(modifier.contexts)
          }))
        );
        const entries: ContextualEntry[] = [];
        const seen = new Set<string>();

        for (const combo of combos) {
          let entry = baseEntry;
          const contexts: Record<string, string> = {};

          for (const modifier of varied) {
            const context = combo[modifier.name];
            const declared = authored(applied[modifier.name][context][id]);

            contexts[modifier.name] = context;

            if (declared) {
              entry = declared;
            }
          }

          if (entry === undefined) {
            continue;
          }

          const composed = { ...entry, contexts };
          const signature = key(composed) + JSON.stringify(contexts);

          if (!seen.has(signature)) {
            seen.add(signature);
            entries.push(composed);
          }
        }

        if (entries.length > 0) {
          annotate(id, entries);
        }
      }
    }
  };
}
