import { describe, expect, test } from 'vitest';

import { theemoTokenInterpreter } from '../../src/dtcg/interpreter.js';

import type { PreprocessedTokens } from 'style-dictionary';

const { preprocessor } = theemoTokenInterpreter;

const interpret = (dictionary: PreprocessedTokens): Record<string, unknown> =>
  preprocessor(dictionary, {}) as Record<string, unknown>;

describe('theemoTokenInterpreter', () => {
  test('moves extension transforms onto plain values', () => {
    const result = interpret({
      palette: {
        base: { $type: 'color', $value: '#ff0000' },
        ramp: {
          $type: 'color',
          $value: '{palette.base}',
          $extensions: { 'io.theemo': { transforms: { lightness: -40 } } }
        }
      }
    });

    expect((result.palette as Record<string, unknown>).base).toStrictEqual({
      $type: 'color',
      $value: '#ff0000'
    });
    expect((result.palette as Record<string, unknown>).ramp).toStrictEqual({
      $type: 'color',
      $value: { value: '{palette.base}', transforms: { lightness: -40 } },
      $extensions: { 'io.theemo': { transforms: { lightness: -40 } } }
    });
  });

  test('leaves constrained values alone', () => {
    const entries = [
      { value: '#000', features: { 'color-scheme': 'light' } },
      { value: '#fff', features: { 'color-scheme': 'dark' } }
    ];

    const result = interpret({
      text: { normal: { $type: 'color', $value: entries } }
    });

    expect((result.text as Record<string, { $value: unknown }>).normal.$value).toBe(entries);
  });

  test('rewrites already computed values without touching them again', () => {
    const value = { value: '{color.red}', transforms: { alpha: -50 } };
    const result = interpret({
      color: { muted: { $type: 'color', $value: value } }
    });

    expect((result.color as Record<string, { $value: unknown }>).muted.$value).toStrictEqual(value);
  });

  test('types inherited from groups still reach tokens', () => {
    const result = interpret({
      color: {
        $type: 'color',
        brand: { $value: '#f00', $extensions: { 'io.theemo': { transforms: { hue: 10 } } } }
      }
    });

    expect((result.color as Record<string, { $value: unknown }>).brand.$value).toStrictEqual({
      value: '#f00',
      transforms: { hue: 10 }
    });
  });
});
