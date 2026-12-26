import fs from 'node:fs';
import path from 'node:path';

import { isComputedValue, isConstrainedValue, THEEMO_EXTENSION } from '@theemo/tokens';
import type {
  ColorTransform,
  ConstrainedValue,
  Token,
  TokenCollection,
  TokenType,
  TokenValue,
  TheemoExtension
} from '@theemo/tokens';

import { defaultGetModifier } from './constraints';
import { isObject } from './utils';

import type { DtcgModifierContext, DtcgWriterConfig } from './config';

const FORMAT_SCHEMA = 'https://www.designtokens.org/schemas/2025.10/format.json';
const RESOLVER_SCHEMA = 'https://www.designtokens.org/schemas/2025.10/resolver.json';

/**
 * The design system name, read from `theemo.name` in the `package.json` of the
 * current working directory. Falls back to `theemo` with a hint on how to
 * change it.
 */
function findSystemName(): string {
  const fallback = 'theemo';

  try {
    const file = path.join(process.cwd(), 'package.json');
    const contents = fs.readFileSync(file, 'utf8');
    const pkg: unknown = JSON.parse(contents);

    if (isObject(pkg) && isObject(pkg.theemo) && typeof pkg.theemo.name === 'string') {
      const name = pkg.theemo.name.trim();

      if (name !== '') {
        return name;
      }
    }
  } catch {
    // no readable package.json, the fallback below applies
  }

  console.warn(
    `[dtcg] package.json has no "theemo.name", falling back to "${fallback}". Add { "theemo": { "name": "your-design-system" } } to package.json to change it.`
  );

  return fallback;
}

/**
 * A single variant of a theemo value: a plain or computed value, optionally
 * bound to constraints (which become resolver modifier contexts).
 */
interface Entry {
  value?: unknown;
  features?: Record<string, string | string[]>;
  scope?: string;
  transforms?: ColorTransform;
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
 * Builds the `$extensions` document holding the transforms of a computed
 * value, or `undefined` when there is nothing to store.
 */
function buildExtensions(extension: TheemoExtension) {
  if (!extension.transforms) {
    return void 0;
  }

  return { [THEEMO_EXTENSION]: { transforms: extension.transforms } };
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
  #name?: string;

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

  #systemName() {
    this.#name ??= findSystemName();

    return this.#name;
  }

  #resolverFile() {
    return path.join(
      this.#directory(),
      this.#config.resolverFile ?? `${this.#systemName()}.resolver.json`
    );
  }

  #writeToken(token: Token) {
    const config = this.#config;
    const set = config.setForToken?.(token) ?? 'base';
    const file = config.fileForToken?.(token) ?? this.#defaultFileForToken(token);
    const tokenPath = config.pathForToken?.(token) ?? token.name.split('.');
    const relative = set === 'base' ? `${file}.tokens.json` : `${set}/${file}.tokens.json`;
    const raw = token.$value as TokenValue<TokenType> | undefined;

    // theemo tokens store DTCG values, the value is written as it is
    if (raw !== undefined && isConstrainedValue(raw)) {
      this.#writeConstrainedToken(
        token,
        Array.isArray(raw) ? raw : [raw],
        set,
        relative,
        tokenPath
      );

      return;
    }

    // transforms of computed values are described in the theemo extensions,
    // never applied to the written value
    let value: unknown = raw;
    const extension: TheemoExtension = {};

    if (raw !== undefined && isComputedValue(raw) && !Array.isArray(raw)) {
      extension.transforms = raw.transforms;
      value = raw.value;
    }

    this.#registerSet(set, relative);
    setPath(this.#ensureFile(relative), tokenPath, this.#buildToken(token, value, extension));
  }

  #writeConstrainedToken(
    token: Token,
    constrained: ConstrainedValue<TokenType>[],
    set: string,
    relative: string,
    tokenPath: string[]
  ) {
    // constrained values become resolver modifier contexts, entries without a
    // modifier equivalent are skipped
    const targets = constrained.map((entry) => this.#modifierFor(entry, token));

    targets.forEach((target) => {
      if (!target) {
        console.warn(
          `[dtcg] "${token.name}" has a constrained value which cannot be expressed as a modifier, it is skipped. Customize getModifier() to map it.`
        );
      }
    });

    // the base value mirrors the first entry so the set files stay valid on
    // their own; the context's file carries the entry's transforms, and wins
    // when the resolver applies it
    const baseEntry = constrained[0] as Entry | undefined;

    this.#registerSet(set, relative);
    setPath(this.#ensureFile(relative), tokenPath, this.#buildToken(token, baseEntry?.value, {}));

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

  #modifierFor(entry: ConstrainedValue<TokenType>, token: Token): DtcgModifierContext | undefined {
    return this.#config.getModifier
      ? this.#config.getModifier(entry, token)
      : defaultGetModifier(entry);
  }

  #buildToken(token: Token, value: unknown, extension: TheemoExtension): Record<string, unknown> {
    const json: Record<string, unknown> = {};

    if (token.$description) {
      json.$description = token.$description;
    }

    if (token.$type) {
      json.$type = token.$type;
    }

    json.$value = value;

    // the same approach as the style-dictionary writer: custom data is merged
    // into the token object
    if (this.#config.dataForToken) {
      Object.assign(json, this.#config.dataForToken(token));
    }

    if (token.$deprecated !== undefined) {
      json.$deprecated = token.$deprecated;
    }

    const extensions = buildExtensions(extension);

    if (extensions) {
      json.$extensions = extensions;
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

    const json: Record<string, unknown> = {};

    if (token.$type) {
      json.$type = token.$type;
    }

    json.$value = entry.value;

    // transforms belong to the entry, they are stored right where the value
    // lives, and are never applied to the written value
    const extensions = buildExtensions({ transforms: entry.transforms });

    if (extensions) {
      json.$extensions = extensions;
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
      name: this.#systemName(),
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
