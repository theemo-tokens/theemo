import fs from 'node:fs';
import path from 'node:path';

import { isConstrainedValue } from '@theemo/tokens';
import type { ConstrainedValue, Token, TokenCollection, TokenType } from '@theemo/tokens';

import { defaultGetModifier, THEEMO_EXTENSIONS_KEY } from './constraints';
import { toDtcgType, toDtcgValue } from './theemo-to-dtcg';
import { isObject } from './utils';

import type { DtcgModifierContext, DtcgWriterConfig } from './config';
import type { TheemoExtensions } from './utils';

const FORMAT_SCHEMA = 'https://www.designtokens.org/schemas/2025.10/format.json';
const RESOLVER_SCHEMA = 'https://www.designtokens.org/schemas/2025.10/resolver.json';

interface Entry {
  value?: unknown;
  features?: Record<string, string | string[]>;
  scope?: string;
}

interface ModifierWalk {
  name: string;
  contexts: Map<string, string>;
  defaultContext: string;
}

function sanitize(context: string): string {
  return context.replaceAll(/[^a-zA-Z0-9._-]/gu, '-');
}

/**
 * Builds the `$extensions` document, or `undefined` when there is nothing to
 * store.
 */
function buildExtensions(
  extensions: TheemoExtensions,
  keys: ('constraints' | 'computed' | 'typography' | 'data')[]
) {
  const extension: Record<string, unknown> = {};

  for (const key of keys) {
    if (extensions[key]) {
      extension[key] = extensions[key];
    }
  }

  if (Object.keys(extension).length === 0) {
    return void 0;
  }

  return { [THEEMO_EXTENSIONS_KEY]: extension };
}

/**
 * Sets `value` at `segments` within `root`, creating intermediate objects.
 */
function setPath(root: Record<string, unknown>, segments: string[], value: unknown) {
  let node = root;

  for (const segment of segments) {
    if (!isObject(node[segment])) {
      node[segment] = {};
    }

    node = node[segment] as Record<string, unknown>;
  }

  Object.assign(node, value);
}

export default class DtcgWriter {
  #config: DtcgWriterConfig;
  #files = new Map<string, Record<string, unknown>>();
  #sets = new Map<string, string[]>();
  #modifiers = new Map<string, ModifierWalk>();

  constructor(config: DtcgWriterConfig = {}) {
    this.#config = config;
  }

  write(tokens: TokenCollection): void {
    for (const token of tokens) {
      this.#writeToken(token);
    }

    for (const [relative, contents] of this.#files) {
      this.#writeFile(path.join(this.#directory(), relative), contents);
    }

    if (this.#config.writeResolver ?? true) {
      this.#writeFile(this.#resolverFile(), this.#buildResolver());
    }
  }

  #directory() {
    return this.#config.directory ?? 'tokens';
  }

  #resolverFile() {
    return path.join(
      this.#directory(),
      this.#config.resolverFile ?? `${this.#config.name ?? 'theemo'}.resolver.json`
    );
  }

  #writeToken(token: Token) {
    const config = this.#config;
    const set = config.setForToken?.(token) ?? 'base';
    const file = config.fileForToken?.(token) ?? this.#defaultFileForToken(token);
    const tokenPath = config.pathForToken?.(token) ?? token.name.split('.');
    const relative = set === 'base' ? `${file}.tokens.json` : `${set}/${file}.tokens.json`;
    const extensions: TheemoExtensions = {};

    if (config.dataForToken) {
      const data = config.dataForToken(token);

      if (Object.keys(data).length > 0) {
        extensions.data = data;
      }
    }

    if (isConstrainedValue(token.value as never)) {
      this.#writeConstrainedToken(
        token,
        token.value as Entry[],
        set,
        relative,
        tokenPath,
        extensions
      );

      return;
    }

    const value = this.#convert(token, token.value, extensions);

    this.#registerSet(set, relative);
    setPath(this.#ensureFile(relative), tokenPath, this.#buildToken(token, value, extensions));
  }

  #writeConstrainedToken(
    token: Token,
    constrained: Entry[],
    set: string,
    relative: string,
    tokenPath: string[],
    extensions: TheemoExtensions
  ) {
    // feature constraints are supported natively through resolver modifiers;
    // only entries the resolver cannot express (scope, conjunctions of
    // features) end up in the theemo extensions
    const targets = constrained.map((entry) => this.#modifierFor(entry, token));
    const fallback = constrained.filter((_, index) => targets[index] === undefined);

    if (fallback.length > 0) {
      extensions.constraints = fallback.map((entry) => this.#buildConstraint(token, entry));
    }

    // the base value mirrors the first entry so the set files stay valid on
    // their own; the default context's file carries the full entry, including
    // its transforms, and wins when the resolver applies it
    const value = this.#convert(token, constrained[0]?.value, {});

    this.#registerSet(set, relative);
    setPath(this.#ensureFile(relative), tokenPath, this.#buildToken(token, value, extensions));

    constrained.forEach((entry, index) => {
      const target = targets[index];

      if (target) {
        this.#writeModifierEntry(target, token, entry, tokenPath);
      }
    });
  }

  #defaultFileForToken(token: Token): string {
    return token.name.includes('.') ? token.name.split('.')[0] : 'tokens';
  }

  #modifierFor(entry: Entry, token: Token): DtcgModifierContext | undefined {
    const constraint = { ...entry, features: entry.features } as ConstrainedValue<TokenType>;

    return this.#config.getModifier
      ? this.#config.getModifier(constraint, token)
      : defaultGetModifier(constraint);
  }

  #convert(token: Token, value: unknown, extensions: TheemoExtensions): unknown {
    return toDtcgValue(token.type, value, extensions);
  }

  #buildConstraint(token: Token, entry: Entry): Record<string, unknown> {
    const extensions: TheemoExtensions = {};
    const value = this.#convert(token, entry.value, extensions);

    const json: Record<string, unknown> = {};

    if (extensions.computed) {
      json.computed = extensions.computed;
    }

    if (value !== undefined) {
      json.value = value;
    }

    if (entry.features) {
      json.features = entry.features;
    }

    if (entry.scope) {
      json.scope = entry.scope;
    }

    return json;
  }

  #buildToken(token: Token, value: unknown, extensions: TheemoExtensions): Record<string, unknown> {
    const json: Record<string, unknown> = {};

    if (token.description) {
      json.$description = token.description;
    }

    const type = toDtcgType(token.type);

    if (type) {
      json.$type = type;
    }

    json.$value = value;

    const deprecated = (token as Token & { deprecated?: string | boolean }).deprecated;

    if (deprecated !== undefined) {
      json.$deprecated = deprecated;
    }

    const extra = buildExtensions(extensions, ['constraints', 'computed', 'typography', 'data']);

    if (extra) {
      json.$extensions = extra;
    }

    return json;
  }

  #writeModifierEntry(
    target: DtcgModifierContext,
    token: Token,
    entry: Entry,
    tokenPath: string[]
  ) {
    let modifier = this.#modifiers.get(target.modifier);

    if (!modifier) {
      modifier = { name: target.modifier, contexts: new Map(), defaultContext: target.context };
      this.#modifiers.set(target.modifier, modifier);
    }

    let contextFile = modifier.contexts.get(target.context);

    if (!contextFile) {
      contextFile = path
        .join('modifiers', target.modifier, `${sanitize(target.context)}.tokens.json`)
        .replaceAll(path.sep, '/');
      modifier.contexts.set(target.context, contextFile);
    }

    const extensions: TheemoExtensions = {};
    const value = this.#convert(token, entry.value, extensions);
    const json: Record<string, unknown> = {};
    const type = toDtcgType(token.type);

    if (type) {
      json.$type = type;
    }

    json.$value = value;

    // transforms and typography extras belong to the entry, they are stored
    // right where the value lives
    const extra = buildExtensions(extensions, ['computed', 'typography']);

    if (extra) {
      json.$extensions = extra;
    }

    setPath(this.#ensureFile(contextFile), tokenPath, json);
  }

  #registerSet(set: string, relative: string) {
    const sources = this.#sets.get(set) ?? [];

    if (!sources.includes(relative)) {
      sources.push(relative);
    }

    this.#sets.set(set, sources);
  }

  #ensureFile(relative: string): Record<string, unknown> {
    let file = this.#files.get(relative);

    if (!file) {
      file = (this.#config.schema ?? true) ? { $schema: FORMAT_SCHEMA } : {};
      this.#files.set(relative, file);
    }

    return file;
  }

  #buildResolver() {
    const resolverDir = path.dirname(this.#resolverFile());
    const directory = this.#directory();
    const ref = (file: string) => ({
      $ref: `./${path.relative(resolverDir, path.join(directory, file)).replaceAll(path.sep, '/')}`
    });

    const document: Record<string, unknown> = {
      ...((this.#config.schema ?? true) ? { $schema: RESOLVER_SCHEMA } : {}),
      name: this.#config.name ?? 'theemo',
      version: '2025.10',
      resolutionOrder: [
        ...[...this.#sets.keys()].map((set) => ({ $ref: `#/sets/${set}` })),
        ...[...this.#modifiers.keys()].map((modifier) => ({ $ref: `#/modifiers/${modifier}` }))
      ],
      sets: Object.fromEntries(
        [...this.#sets.entries()].map(([set, sources]) => [
          set,
          { sources: sources.map((file) => ref(file)) }
        ])
      )
    };

    if (this.#modifiers.size > 0) {
      document.modifiers = Object.fromEntries(
        [...this.#modifiers.entries()].map(([name, modifier]) => [
          name,
          {
            contexts: Object.fromEntries(
              [...modifier.contexts.entries()].map(([context, file]) => [context, [ref(file)]])
            ),
            default: modifier.defaultContext
          }
        ])
      );
    }

    return document;
  }

  #writeFile(target: string, contents: unknown) {
    const parent = path.dirname(target);

    if (!fs.existsSync(parent)) {
      fs.mkdirSync(parent, { recursive: true });
    }

    fs.writeFileSync(target, `${JSON.stringify(contents, undefined, '  ')}\n`);
  }
}
