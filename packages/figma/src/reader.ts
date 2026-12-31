import { Api as FigmaClient } from 'figma-api';
import merge from 'lodash.merge';

import { TokenCollection } from '@theemo/tokens';
import type { Token } from '@theemo/tokens';

import { debugSnapshot, debugToken, getOriginFromHook } from './debug.js';
import { DEFAULT_PARSER_CONFIG } from './defaults.js';
import FigmaParser from './plugins/figma-parser.js';

import type { FigmaReaderConfig } from './config.js';
import type { FigmaParserConfigWithDefaults } from './defaults.js';
import type { Plugin } from './plugin.js';
import type { FigmaToken } from './token.js';
import type { GetFileResult } from 'figma-api/lib/api-types.js';

type FigmaReaderConfigWithParser = FigmaReaderConfig & {
  parser: FigmaParserConfigWithDefaults;
};

interface Parser extends Required<Pick<Plugin, 'parse'>> {}

interface Resolver extends Required<Pick<Plugin, 'resolve' | 'name'>> {}

export default class FigmaReader {
  private config: FigmaReaderConfigWithParser;
  private transformed = new Map<string, Token>();
  private plugins: Plugin[];

  constructor(config: FigmaReaderConfig) {
    this.config = {
      ...config,
      parser: {
        ...DEFAULT_PARSER_CONFIG,
        ...config.parser
      }
    };

    this.plugins = [new FigmaParser(), ...this.config.plugins];
  }

  async read(): Promise<TokenCollection> {
    // setup plugins
    await Promise.all(this.plugins.map(async (plugin) => plugin.setup?.(this.config.parser)));

    let figmaTokens = new TokenCollection<FigmaToken>();

    for (const fileId of this.config.files) {
      const file = await this.load(fileId);

      figmaTokens = figmaTokens.merge(this.parse(file, fileId));
    }

    const tokens = figmaTokens
      // step 1: resolve tokens
      .map((token: FigmaToken) => this.resolveToken(token, figmaTokens))
      // step 2: classify tokens
      .map((token) => this.classifyToken(token))
      // step 3: transform FigmaToken into Token
      .map((token) => this.transformToken(token));

    return tokens;
  }

  private parse(file: GetFileResult, fileId: string): TokenCollection<FigmaToken> {
    let tokens = new TokenCollection<FigmaToken>();

    const parsers = this.plugins.filter((plugin) => plugin.parse !== undefined) as Parser[];

    for (const parser of parsers) {
      tokens = tokens.merge(parser.parse(file, fileId));
    }

    // parse tokens from variables
    // enterprise plan only
    // tbd.

    return tokens;
  }

  private async load(file: string) {
    // read figma
    const figmaClient = new FigmaClient({
      personalAccessToken: this.config.secret
    });

    const pluginData = this.plugins
      .map((plugin) => plugin.getPluginData?.())
      .filter((data) => data !== undefined);

    return figmaClient.getFile(file, {
      plugin_data: [...new Set(pluginData)].join(',')
    });
  }

  private resolveToken(token: FigmaToken, tokens: TokenCollection<FigmaToken>): FigmaToken {
    let t = { ...token };

    const resolvers = this.plugins.filter((plugin) => plugin.resolve !== undefined) as Resolver[];

    for (const resolver of resolvers) {
      t = resolver.resolve(token, tokens);

      // no explicit before: when the plugin annotated its own change on this
      // step the state already matches and this fallback annotation is
      // dropped, otherwise it captures what the plugin did
      debugToken({
        name: token.name,
        step: `resolve:${resolver.name}`,
        stepLabel: `${resolver.name}: Resolve`,
        label: `Resolved by plugin "${resolver.name}"`,
        after: debugSnapshot(t),
        details: { plugin: resolver.name }
      });
    }

    return t;
  }

  private classifyToken(token: FigmaToken): FigmaToken {
    const before = debugSnapshot(token);

    token.$type = this.getTypeFromToken(token);

    debugToken({
      name: token.name,
      step: 'classify:type',
      stepLabel: 'Classify Tokens: Detect $type',
      label: `Classified as type "${token.$type}"`,
      before,
      after: debugSnapshot(token),
      hooks: [
        {
          hook: 'parser.getTypeFromToken',
          origin: getOriginFromHook('getTypeFromToken', this.config.parser.getTypeFromToken),
          returns: token.$type
        }
      ]
    });

    return token;
  }

  private transformToken(token: FigmaToken): Token {
    if (this.transformed.has(token.name)) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      return this.transformed.get(token.name)!;
    }

    const pluginProperties = this.plugins
      .filter((plugin) => plugin.getProperties !== undefined)
      .map((plugin) => plugin.getProperties?.(token))
      // eslint-disable-next-line unicorn/no-array-reduce
      .reduce((prev, actual) => {
        return merge(prev, actual);
      }, {});

    const parserProperties = this.getPropertiesForToken(token);

    const transformed = {
      name: token.name,
      $description: token.$description,
      $type: token.$type,
      $value: token.$value,
      ...pluginProperties,
      ...parserProperties
    } as Token;

    if (
      Object.keys(parserProperties).length > 0 ||
      Object.keys(pluginProperties ?? {}).length > 0
    ) {
      debugToken({
        name: token.name,
        step: 'classify:properties',
        stepLabel: 'Classify Tokens: Properties',
        label: `Apply properties to "${transformed.name}"`,
        before: debugSnapshot(token),
        after: transformed,
        details: { pluginProperties: Object.keys(pluginProperties ?? {}) },
        hooks: [
          {
            hook: 'parser.getPropertiesForToken',
            origin: this.config.parser.getPropertiesForToken ? 'user' : 'default',
            returns: parserProperties
          }
        ]
      });
    }

    this.transformed.set(token.name, transformed);

    return transformed;
  }

  private getPropertiesForToken(token: FigmaToken): Record<string, unknown> {
    return this.config.parser.getPropertiesForToken?.(token, token.figma.file) ?? {};
  }

  private getTypeFromToken(token: FigmaToken) {
    return this.config.parser.getTypeFromToken(token);
  }
}
