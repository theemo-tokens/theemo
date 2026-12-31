import { createTokenDebug } from '#/debug/context.js';

import { TokenCollection } from '@theemo/tokens';
import type { Token } from '@theemo/tokens';

import type { HookCall } from '#/debug/types.js';
import type { LexerConfig } from './config.js';

interface Stage {
  step: string;
  label: string;
  /** name of the config callback this stage wraps */
  hook: string;
}

// records steps like `lexer:normalize`, tool name and phase set once
const debugToken = createTokenDebug('lexer', { tool: 'Lexer', phase: 'lex' });

const STAGES: Record<'normalize' | 'classify' | 'filter', Stage> = {
  normalize: {
    step: 'normalize',
    label: 'Normalize Tokens',
    hook: 'config.normalizeToken'
  },
  classify: {
    step: 'classify',
    label: 'Classify Tokens',
    hook: 'config.classifyToken'
  },
  filter: { step: 'filter', label: 'Filter Tokens', hook: 'config.filterToken' }
};

export class Lexer {
  private config: LexerConfig;
  private rawTokens: TokenCollection = new TokenCollection();
  private normalizedTokens: TokenCollection = new TokenCollection();
  private classifiedTokens: TokenCollection = new TokenCollection();

  constructor(config: LexerConfig) {
    this.config = config;
  }

  analyze(tokens: TokenCollection): TokenCollection {
    this.rawTokens = tokens;

    // normalization
    this.normalizedTokens = this.runStage('normalize', tokens, (token) =>
      this.normalizeToken(token)
    );

    // classification
    this.classifiedTokens = this.runStage('classify', this.normalizedTokens, (token) =>
      this.classifyToken(token)
    );

    // filter
    return this.runFilter(this.classifiedTokens);
  }

  /**
   * Maps all tokens through a stage callback and annotates the tokens the
   * callback changed. Unconfigured stages are pass-through, and a stage that
   * changed nothing never shows up, steps emerge from the token annotations.
   */
  private runStage(
    stage: 'normalize' | 'classify',
    tokens: TokenCollection,
    transform: (token: Token) => Token
  ): TokenCollection {
    const callback = stage === 'normalize' ? this.config.normalizeToken : this.config.classifyToken;

    if (!callback) {
      return tokens;
    }

    const { step, label, hook } = STAGES[stage];
    const hooks: HookCall[] = [{ hook, origin: 'user' }];

    return tokens.map((token) => {
      const transformed = transform(token);

      debugToken({
        name: token.name,
        step,
        stepLabel: label,
        label: `${hook} changed the token`,
        before: token,
        after: transformed,
        // the return value of the hook is the new state of the token
        hooks
      });

      return transformed;
    });
  }

  private runFilter(tokens: TokenCollection): TokenCollection {
    if (!this.config.filterToken) {
      return tokens;
    }

    const { step, label, hook } = STAGES.filter;

    return tokens.filter((token) => {
      const keep = this.filterToken(token);

      if (!keep) {
        debugToken({
          name: token.name,
          step,
          stepLabel: label,
          label: `${hook} returned false, the token is dropped`,
          before: token,
          removed: true,
          hooks: [{ hook, origin: 'user', returns: false }]
        });
      }

      return keep;
    });
  }

  private normalizeToken(token: Token): Token {
    return (
      this.config.normalizeToken?.(token, {
        raw: this.rawTokens
      }) ?? token
    );
  }

  private classifyToken(token: Token): Token {
    return (
      this.config.classifyToken?.(token, {
        raw: this.rawTokens,
        normalized: this.normalizedTokens
      }) ?? token
    );
  }

  private filterToken(token: Token): boolean {
    return (
      this.config.filterToken?.(token, {
        raw: this.rawTokens,
        normalized: this.normalizedTokens,
        classified: this.classifiedTokens
      }) ?? true
    );
  }
}
