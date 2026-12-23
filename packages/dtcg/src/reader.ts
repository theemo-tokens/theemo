import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { defineConfig, Logger, parse } from '@terrazzo/parser';

import { TokenCollection } from '@theemo/tokens';
import type { Token, TokenType } from '@theemo/tokens';

import { defaultGetConstraints, THEEMO_EXTENSIONS_KEY } from './constraints';
import { toTheemoType, toTheemoValue } from './dtcg-to-theemo';
import { isObject } from './utils';

import type { DtcgReaderConfig } from './config';
import type { TheemoExtensions, TheemoExtensionConstraint } from './utils';
import type { Resolver, ResolverModifierNormalized, TokenNormalized } from '@terrazzo/parser';

const PREFERRED_DEFAULT_CONTEXTS = new Set(['default', 'base', 'light', 'less', 'no-preference']);

interface ModifierWalk {
  name: string;
  /** Context names, the default context first */
  contexts: string[];
  defaultContext: string;
}

interface ImplicitModifier extends ModifierWalk {
  files: Map<string, string>;
}

interface ImplicitResolver {
  filename: URL;
  resolver: Record<string, unknown>;
}

function resolveFiles(patterns: string | string[]): string[] {
  const list = Array.isArray(patterns) ? patterns : [patterns];
  const found = new Set<string>();

  for (const pattern of list) {
    if (pattern.includes('*')) {
      for (const match of fs.globSync(pattern, { cwd: process.cwd() })) {
        found.add(path.resolve(match));
      }
    } else if (fs.existsSync(pattern)) {
      found.add(path.resolve(pattern));
    }
  }

  return [...found].toSorted((a, b) => a.localeCompare(b));
}

function contextNameOf(file: string): string {
  return path.basename(file).replace(/(\.tokens)?\.json$/, '');
}

function tokenIdsOf(file: string): Set<string> {
  const ids = new Set<string>();
  const json: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));

  const walk = (node: unknown, prefix: string[]) => {
    if (!isObject(node)) {
      return;
    }

    if ('$value' in node) {
      ids.add(prefix.join('.'));
      return;
    }

    for (const [key, child] of Object.entries(node)) {
      if (key === '$root') {
        ids.add(prefix.join('.'));
      } else if (!key.startsWith('$')) {
        walk(child, [...prefix, key]);
      }
    }
  };

  walk(json, []);

  return ids;
}

function commonAncestor(files: string[]): string {
  const directories = files.map((file) => path.dirname(file));
  let ancestor = directories[0];

  for (const directory of directories.slice(1)) {
    while (directory !== ancestor && !directory.startsWith(`${ancestor}${path.sep}`)) {
      const parent = path.dirname(ancestor);

      /* c8 ignore next 3 */
      if (parent === ancestor) {
        return ancestor;
      }

      ancestor = parent;
    }
  }

  return ancestor;
}

/**
 * Default interpretation of plain files, mirroring how Figma exports variable
 * collections with modes: a directory whose files share token names becomes a
 * modifier, with each file as a context.
 */
function buildImplicitResolver(files: string[]): ImplicitResolver {
  const byDirectory = new Map<string, string[]>();

  for (const file of files) {
    const directory = path.dirname(file);
    const list = byDirectory.get(directory) ?? [];

    list.push(file);
    byDirectory.set(directory, list);
  }

  const sets: { name: string; sources: string[] }[] = [];
  const modifiers: ImplicitModifier[] = [];
  const baseSources: string[] = [];

  for (const [directory, directoryFiles] of [...byDirectory.entries()].toSorted((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    const idsByFile = directoryFiles.map((file) => [file, tokenIdsOf(file)] as const);
    const sharesIds = idsByFile.some(([, ids], index) =>
      idsByFile.slice(index + 1).some(([, other]) => [...ids].some((id) => other.has(id)))
    );

    if (directoryFiles.length < 2 || !sharesIds) {
      baseSources.push(...directoryFiles);
      continue;
    }

    const contexts = directoryFiles.map((file) => contextNameOf(file));
    const defaultContext =
      contexts.find((context) => PREFERRED_DEFAULT_CONTEXTS.has(context.toLowerCase())) ??
      contexts[0];

    modifiers.push({
      name: path.basename(directory),
      contexts: [defaultContext, ...contexts.filter((context) => context !== defaultContext)],
      defaultContext,
      files: new Map(directoryFiles.map((file) => [contextNameOf(file), file]))
    });
  }

  if (baseSources.length > 0) {
    sets.push({ name: 'base', sources: baseSources });
  }

  const directory = commonAncestor(files);
  const ref = (file: string) => ({
    $ref: `./${path.relative(directory, file).replaceAll(path.sep, '/')}`
  });
  const resolver: Record<string, unknown> = {
    $schema: 'https://www.designtokens.org/schemas/2025.10/resolver.json',
    name: 'theemo (implicit)',
    version: '2025.10',
    resolutionOrder: [
      ...sets.map((set) => ({ $ref: `#/sets/${set.name}` })),
      ...modifiers.map((modifier) => ({ $ref: `#/modifiers/${modifier.name}` }))
    ],
    sets: Object.fromEntries(
      sets.map((set) => [set.name, { sources: set.sources.map((file) => ref(file)) }])
    )
  };

  if (modifiers.length > 0) {
    resolver.modifiers = Object.fromEntries(
      modifiers.map((modifier) => [
        modifier.name,
        {
          contexts: Object.fromEntries(
            [...modifier.files.entries()].map(([context, file]) => [context, [ref(file)]])
          ),
          default: modifier.defaultContext
        }
      ])
    );
  }

  return {
    filename: new URL('theemo-implicit.resolver.json', pathToFileURL(`${directory}/`)),
    resolver
  };
}

function rawValueOf(token: TokenNormalized): string {
  const raw = (token.originalValue as { $value?: unknown } | undefined)?.$value ?? token.$value;

  return JSON.stringify(raw);
}

function unRaw(raw: string): unknown {
  return JSON.parse(raw);
}

function theemoExtensionsOf(token: TokenNormalized): TheemoExtensions {
  const entry = token.$extensions?.[THEEMO_EXTENSIONS_KEY];

  return isObject(entry) ? entry : {};
}

/**
 * The authored value of a token, including the extension parts that belong to
 * it (transforms, and typography sub-values the spec drops). The raw `$value`
 * alone is not enough: the same value may come with different transforms.
 */
function permutationKey(token: TokenNormalized): string {
  const extensions = theemoExtensionsOf(token);

  return JSON.stringify([rawValueOf(token), extensions.computed, extensions.typography]);
}

/**
 * The value of a constrained token within one permutation.
 */
function permutationValue(token: TokenNormalized, type: TokenType | undefined): unknown {
  const extensions = theemoExtensionsOf(token);
  const value = toTheemoValue(type, unRaw(rawValueOf(token)), extensions);

  if (extensions.computed) {
    return { value, transforms: extensions.computed.transforms };
  }

  return value;
}

function constraintValue(
  type: TokenType | undefined,
  constraint: TheemoExtensionConstraint,
  tokenExtensions: TheemoExtensions
): unknown {
  const value = toTheemoValue(type, constraint.value, tokenExtensions);

  if (constraint.computed) {
    return { value, transforms: constraint.computed.transforms };
  }

  return value;
}

function walkModifiers(resolver: Resolver): ModifierWalk[] {
  const modifiers = resolver.source.modifiers;

  if (!modifiers) {
    return [];
  }

  return Object.values(modifiers).map((modifier: ResolverModifierNormalized) => {
    const contexts = Object.keys(modifier.contexts);
    const defaultContext = modifier.default ?? contexts[0];

    return {
      name: modifier.name,
      contexts: [defaultContext, ...contexts.filter((context) => context !== defaultContext)],
      defaultContext
    };
  });
}

/**
 * The default context of a modifier is the one used within the first
 * permutation.
 */
function modifierDefault(permutations: Record<string, string>[], name: string): string {
  return permutations[0][name];
}

/**
 * Does this modifier change the token (or its presence) across contexts?
 */
function isDiffering(
  modifier: ModifierWalk,
  permutations: Record<string, string>[],
  keys: (string | undefined)[]
): boolean {
  const distinct = new Set<string | undefined>();
  let presentCount = 0;

  for (const [index, permutation] of permutations.entries()) {
    const isDefaultElsewhere = Object.entries(permutation).every(
      ([name, context]) => name === modifier.name || context === modifierDefault(permutations, name)
    );

    if (!isDefaultElsewhere) {
      continue;
    }

    distinct.add(keys[index]);

    if (keys[index] !== undefined) {
      presentCount += 1;
    }
  }

  // a token which is not present in every context is theming, even if its
  // value is always the same
  return distinct.size > 1 || presentCount < modifier.contexts.length;
}

function buildPermutations(modifiers: ModifierWalk[]): Record<string, string>[] {
  if (modifiers.length === 0) {
    return [{}];
  }

  let permutations: Record<string, string>[] = [{}];

  for (const modifier of modifiers) {
    permutations = permutations.flatMap((permutation) =>
      modifier.contexts.map((context) => ({ ...permutation, [modifier.name]: context }))
    );
  }

  return permutations;
}

export default class DtcgReader {
  #config: DtcgReaderConfig;

  constructor(config: DtcgReaderConfig = {}) {
    this.#config = config;
  }

  async read(): Promise<TokenCollection> {
    const { tokens, resolver } = await this.#parse();

    return this.#toTokenCollection(tokens, resolver);
  }

  async #parse() {
    const config = this.#config;
    const cwd = pathToFileURL(`${process.cwd()}/`);
    const files = resolveFiles(config.files ?? 'tokens/**/*.json');

    if (files.length === 0) {
      throw new Error(
        `[dtcg] No token files found for ${JSON.stringify(config.files ?? 'tokens/**/*.json')}`
      );
    }

    let resolverPath: string;
    let resolverContents: string;

    if (config.resolver) {
      resolverPath = path.resolve(config.resolver);
      resolverContents = fs.readFileSync(resolverPath, 'utf8');
    } else {
      const resolverFile = files.find((file) => file.endsWith('.resolver.json'));

      if (resolverFile) {
        resolverPath = resolverFile;
        resolverContents = fs.readFileSync(resolverFile, 'utf8');
      } else {
        const implicit = buildImplicitResolver(files);

        resolverPath = fileURLToPath(implicit.filename);
        resolverContents = JSON.stringify(implicit.resolver);
      }
    }

    const virtual = new Map([[path.resolve(resolverPath), resolverContents]]);
    const req = (src: URL) => {
      const cached = virtual.get(path.resolve(fileURLToPath(src)));

      return Promise.resolve(cached ?? fs.readFileSync(src, 'utf8'));
    };

    const logger = new Logger({ level: config.logLevel ?? 'error' });
    const resolverUrl = pathToFileURL(resolverPath);
    const parserConfig = defineConfig({ tokens: [resolverPath], plugins: [] }, { cwd, logger });
    const sources = [{ filename: resolverUrl, src: resolverContents }];

    return parse(sources, {
      config: parserConfig,
      logger,
      req,
      skipLint: config.skipLint ?? true
    });
  }

  #toTokenCollection(
    baseTokens: Record<string, TokenNormalized>,
    resolver: Resolver
  ): TokenCollection {
    const config = this.#config;
    const tokens = new TokenCollection<Token>();
    const modifiers = walkModifiers(resolver);
    const permutations = buildPermutations(modifiers);
    const applied = permutations.map((permutation) =>
      Object.keys(permutation).length === 0 ? baseTokens : resolver.apply(permutation)
    );

    const ids = new Set<string>();

    for (const set of applied) {
      for (const id of Object.keys(set)) {
        ids.add(id);
      }
    }

    for (const id of ids) {
      const permTokens: (TokenNormalized | undefined)[] = applied.map((set) =>
        Object.hasOwn(set, id) ? set[id] : undefined
      );
      const keys: (string | undefined)[] = permTokens.map((each) =>
        each ? permutationKey(each) : undefined
      );
      const reference = permTokens.find((each) => each !== undefined);

      if (!reference) {
        continue;
      }

      const token = reference;
      const present = keys.filter((key) => key !== undefined);
      const extensions = theemoExtensionsOf(token);
      const type = toTheemoType(token.$type);

      // constraints the resolver cannot express, kept in the theemo extensions
      const fallback = (extensions.constraints ?? []).map((constraint) => ({
        ...(constraint.features ? { features: constraint.features } : {}),
        ...(constraint.scope ? { scope: constraint.scope } : {}),
        value: constraintValue(type, constraint, extensions)
      }));

      // theming comes from the resolver modifiers; a token holding the same
      // value in every permutation is a plain value
      const isPlain =
        keys[0] !== undefined &&
        new Set(present).size === 1 &&
        present.length === keys.length &&
        fallback.length === 0;

      let value = permutationValue(token, type);

      if (!isPlain) {
        const entries = [
          ...this.#constrainedEntries(permutations, modifiers, permTokens, keys, type),
          ...fallback
        ];

        if (entries.length > 0) {
          value = entries;
        }
      }

      const theemoToken: Token = {
        name: config.getNameFromToken?.(token) ?? token.id,
        type,
        value,
        ...config.getPropertiesForToken?.(token),
        ...extensions.data
      };

      if (token.$description) {
        theemoToken.description = token.$description;
      }

      if (token.$deprecated !== undefined) {
        (theemoToken as Token & { deprecated?: string | boolean }).deprecated = token.$deprecated;
      }

      tokens.add(theemoToken);
    }

    return tokens;
  }

  #constrainedEntries(
    permutations: Record<string, string>[],
    modifiers: ModifierWalk[],
    permTokens: (TokenNormalized | undefined)[],
    keys: (string | undefined)[],
    type: TokenType | undefined
  ): { value?: unknown; features?: Record<string, string | string[]> }[] {
    const config = this.#config;
    const considerContext = config.considerContext ?? (() => true);
    const getConstraints = config.getConstraints ?? defaultGetConstraints;
    const differing = new Set(
      modifiers
        .filter((modifier) => isDiffering(modifier, permutations, keys))
        .map((modifier) => modifier.name)
    );

    // without a differing modifier the modifiers carry nothing
    if (differing.size === 0) {
      return [];
    }

    const entries: { value?: unknown; features?: Record<string, string | string[]> }[] = [];

    permutations.forEach((permutation, index) => {
      const token = permTokens[index];

      if (token === undefined) {
        return;
      }

      const features: Record<string, string | string[]> = {};

      for (const [modifier, context] of Object.entries(permutation)) {
        if (!differing.has(modifier) || !considerContext(modifier, context)) {
          continue;
        }

        const constraints = getConstraints(modifier, context);

        // when a context is not mapped onto theemo constraints, it is skipped
        if (!constraints?.features) {
          return;
        }

        Object.assign(features, constraints.features);
      }

      entries.push({
        value: permutationValue(token, type),
        ...(Object.keys(features).length > 0 ? { features } : {})
      });
    });

    return entries;
  }
}
