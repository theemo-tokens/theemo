import fs from 'node:fs';
import path from 'node:path';

import { createTokenDebug } from '@theemo/sync';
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

import { DEFAULT_WRITER_CONFIG } from './defaults';
import { isObject } from './utils';

import type { DtcgModifierContext, DtcgWriterConfig } from './config';
import type { DtcgWriterConfigWithDefaults } from './defaults';

// records steps like `dtcg:writer:modifier` under the "DTCG Writer" tool group
const debugToken = createTokenDebug('dtcg:writer', { tool: 'DTCG Writer', phase: 'write' });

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
  #config: DtcgWriterConfigWithDefaults;
  #files = new Map<string, Record<string, unknown>>();
  #sets = new Map<string, string[]>();
  #modifiers = new Map<string, ModifierWalk>();
  #name?: string;

  constructor(config: DtcgWriterConfig = {}) {
    this.#config = { ...DEFAULT_WRITER_CONFIG, ...config };
  }

  write(tokens: TokenCollection): void {
    for (const token of tokens) {
      this.#writeToken(token);
    }

    for (const [relative, contents] of this.#files) {
      this.#writeFile(path.join(this.#getDirectory(), relative), contents);
    }

    if (this.#config.writeResolver) {
      this.#writeFile(this.#getResolverFile(), this.#buildResolver());
    }
  }

  #getDirectory(): string {
    return this.#config.directory;
  }

  #getSystemName(): string {
    this.#name ??= findSystemName();

    return this.#name;
  }

  #getResolverFile(): string {
    return path.join(
      this.#getDirectory(),
      this.#config.resolverFile ?? `${this.#getSystemName()}.resolver.json`
    );
  }

  #getSetForToken(token: Token): string {
    return this.#config.setForToken(token);
  }

  #getFileForToken(token: Token): string {
    return this.#config.fileForToken(token);
  }

  #getPathForToken(token: Token): string[] {
    return this.#config.pathForToken(token);
  }

  #getDataForToken(token: Token): Record<string, unknown> {
    return this.#config.dataForToken(token);
  }

  #getModifier(
    constraint: ConstrainedValue<TokenType>,
    token: Token
  ): DtcgModifierContext | undefined {
    return this.#config.getModifier(constraint, token);
  }

  /**
   * Whether a config hook is the user's or the built-in default, by identity
   * against `DEFAULT_WRITER_CONFIG`.
   */
  #hookOrigin(name: keyof DtcgWriterConfigWithDefaults): 'user' | 'default' {
    const current = this.#config[name];

    return current && current !== DEFAULT_WRITER_CONFIG[name] ? 'user' : 'default';
  }

  #writeToken(token: Token) {
    const set = this.#getSetForToken(token);
    const file = this.#getFileForToken(token);
    const tokenPath = this.#getPathForToken(token);
    const relative = set === 'base' ? `${file}.tokens.json` : `${set}/${file}.tokens.json`;
    const raw = token.$value as TokenValue<TokenType> | undefined;

    // theemo tokens store DTCG values, the value is written as it is
    if (raw !== undefined && isConstrainedValue(raw)) {
      this.#writeConstrainedToken(
        token,
        Array.isArray(raw) ? raw : [raw],
        set,
        file,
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

    const data = this.#getDataForToken(token);
    const written = this.#buildToken(token, value, extension, data);

    debugToken({
      name: token.name,
      step: 'write',
      stepLabel: 'Place tokens into their DTCG file entries',
      label: `Written to ${relative}`,
      location: relative,
      // every written place derives from the same token, not from a previous
      // write of it, so the input is stated explicitly
      before: token,
      after: written,
      hooks: this.#placementHooks(set, file, tokenPath, data)
    });

    setPath(this.#ensureFile(relative), tokenPath, written);
  }

  /**
   * The config hooks that placed a token, with their return values for it.
   */
  #placementHooks(set: string, file: string, tokenPath: string[], data: Record<string, unknown>) {
    return [
      { hook: 'config.setForToken', origin: this.#hookOrigin('setForToken'), returns: set },
      { hook: 'config.fileForToken', origin: this.#hookOrigin('fileForToken'), returns: file },
      {
        hook: 'config.pathForToken',
        origin: this.#hookOrigin('pathForToken'),
        returns: tokenPath
      },
      { hook: 'config.dataForToken', origin: this.#hookOrigin('dataForToken'), returns: data }
    ];
  }

  #writeConstrainedToken(
    token: Token,
    constrained: ConstrainedValue<TokenType>[],
    set: string,
    file: string,
    relative: string,
    tokenPath: string[]
  ) {
    // constrained values become resolver modifier contexts, entries without a
    // modifier equivalent are skipped
    const targets = constrained.map((entry) => this.#getModifier(entry, token));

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

    const data = this.#getDataForToken(token);
    const baseToken = this.#buildToken(token, baseEntry?.value, {}, data);

    debugToken({
      name: token.name,
      step: 'write',
      stepLabel: 'Place tokens into their DTCG file entries',
      label: `Written to ${relative} (base value of the constrained token)`,
      location: relative,
      before: token,
      after: baseToken,
      details: {
        constrainedValues: constrained.length,
        note: 'a constrained $value becomes a base entry plus modifier contexts'
      },
      hooks: this.#placementHooks(set, file, tokenPath, data)
    });

    setPath(this.#ensureFile(relative), tokenPath, baseToken);

    constrained.forEach((entry, index) => {
      const target = targets[index];

      if (target) {
        this.#writeModifierEntry(target, token, entry, tokenPath);
      }
    });
  }

  #buildToken(
    token: Token,
    value: unknown,
    extension: TheemoExtension,
    data: Record<string, unknown>
  ): Record<string, unknown> {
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
    Object.assign(json, data);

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

    debugToken({
      name: token.name,
      step: 'modifier',
      stepLabel: 'Write modifier contexts of constrained values',
      label: `Written to ${contextFile}, modifier "${target.modifier}" = "${target.context}"`,
      location: contextFile,
      // every modifier context derives from the same token state
      before: token,
      after: json,
      details: { path: tokenPath.join('.') },
      hooks: [
        { hook: 'config.getModifier', origin: this.#hookOrigin('getModifier'), returns: target }
      ]
    });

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
      file = this.#config.schema ? { $schema: FORMAT_SCHEMA } : {};
      this.#files.set(relative, file);
    }

    return file;
  }

  #buildResolver() {
    const resolverDir = path.dirname(this.#getResolverFile());
    const directory = this.#getDirectory();
    const buildRef = (file: string) => ({
      $ref: `./${path.relative(resolverDir, path.join(directory, file)).replaceAll(path.sep, '/')}`
    });

    const document: Record<string, unknown> = {
      ...(this.#config.schema ? { $schema: RESOLVER_SCHEMA } : {}),
      name: this.#getSystemName(),
      version: '2025.10',
      resolutionOrder: [
        ...[...this.#sets.keys()].map((set) => ({ $ref: `#/sets/${set}` })),
        ...[...this.#modifiers.keys()].map((modifier) => ({ $ref: `#/modifiers/${modifier}` }))
      ],
      sets: Object.fromEntries(
        [...this.#sets.entries()].map(([set, sources]) => [
          set,
          { sources: sources.map((file) => buildRef(file)) }
        ])
      )
    };

    if (this.#modifiers.size > 0) {
      document.modifiers = Object.fromEntries(
        [...this.#modifiers.entries()].map(([name, modifier]) => [
          name,
          {
            contexts: Object.fromEntries(
              [...modifier.contexts.entries()].map(([context, file]) => [context, [buildRef(file)]])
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
