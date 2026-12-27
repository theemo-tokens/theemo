import { describe, expect, test } from 'vitest';

import { annotate, clearAnnotations } from '../src/constraints.js';
import { transformTheemoValue } from '../src/value.js';

import type { TerrazzoTransformOptions } from '../src/constraints.js';
import type { TokenNormalized } from '@terrazzo/parser';

const options = (overrides: Partial<TerrazzoTransformOptions> = {}): TerrazzoTransformOptions => ({
  tokensSet: {
    'color.dark': { id: 'color.dark' },
    'color.light': { id: 'color.light' },
    'color.brand': { id: 'color.brand' },
    'size.step': { id: 'size.step' }
  } as unknown as Record<string, TokenNormalized>,
  transformAlias: (token) => `var(--${token.id.replaceAll('.', '-')})`,
  ...overrides
});

const token = (id: string, extra: Record<string, unknown> = {}): TokenNormalized =>
  ({ id, $type: 'color', ...extra }) as TokenNormalized;

describe('transformTheemoValue()', () => {
  test('merges color-scheme entries into light-dark()', () => {
    annotate('text.normal', [
      { value: '{color.dark}', features: { 'color-scheme': 'light' } },
      { value: '{color.light}', features: { 'color-scheme': 'dark' } }
    ]);

    expect(transformTheemoValue(token('text.normal'), options())).toBe(
      'light-dark(var(--color-dark), var(--color-light))'
    );

    clearAnnotations();
  });

  test('does not merge when both sides render the same value', () => {
    annotate('text.normal', [
      { value: '{color.dark}', features: { 'color-scheme': 'light' } },
      { value: '{color.dark}', features: { 'color-scheme': 'dark' } }
    ]);

    expect(transformTheemoValue(token('text.normal'), options())).toBeUndefined();

    clearAnnotations();
  });

  test('wraps io.theemo transforms in hsl(from ...)', () => {
    expect(
      transformTheemoValue(
        token('color.ramp', {
          aliasChain: ['color.brand'],
          $extensions: { 'io.theemo': { transforms: { lightness: -40 } } }
        }),
        options()
      )
    ).toBe('hsl(from var(--color-brand) h s calc(l - 40))');
  });

  test('applies transforms of a merged side', () => {
    annotate('text.emphasize', [
      { value: '{color.dark}', features: { 'color-scheme': 'light' } },
      {
        value: '{color.light}',
        transforms: { alpha: -35 },
        features: { 'color-scheme': 'dark' }
      }
    ]);

    expect(transformTheemoValue(token('text.emphasize'), options())).toBe(
      'light-dark(var(--color-dark), hsl(from var(--color-light) h s l / 0.65))'
    );

    clearAnnotations();
  });

  test('passes everything else to the defaults', () => {
    expect(
      transformTheemoValue(token('size.step', { $type: 'number' }), options())
    ).toBeUndefined();
    expect(
      transformTheemoValue(token('color.plain', { aliasChain: ['color.dark'] }), options())
    ).toBeUndefined();
  });
});
