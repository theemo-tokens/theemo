import { describe, expect, test } from 'vitest';

import { theemoTokenInterpreter } from '../../src/dtcg/interpreter.js';

import type { PreprocessedTokens } from 'style-dictionary';

const { preprocessor } = theemoTokenInterpreter;

const interpret = (dictionary: PreprocessedTokens): Record<string, unknown> =>
  preprocessor(dictionary, {}) as Record<string, unknown>;

const namespace = (modifiers: unknown, document?: unknown) => ({
  theemoDtcg: {
    ...(document ? { $document: document } : {}),
    $modifiers: modifiers
  }
});

describe('theemoTokenInterpreter', () => {
  test('passes through dictionaries without the namespace', () => {
    const dictionary = { color: { brand: { $type: 'color', $value: '#fff' } } };

    expect(interpret(dictionary)).toBe(dictionary);
  });

  test('folds modifier files into constrained entries', () => {
    const result = interpret({
      text: { normal: { $type: 'color', $value: '#000' } },
      ...namespace(
        {
          'color-scheme': {
            light: { text: { normal: { $type: 'color', $value: '#000' } } },
            dark: { text: { normal: { $type: 'color', $value: '{palette.white}' } } }
          }
        },
        { modifiers: { 'color-scheme': { contexts: { light: [], dark: [] }, default: 'light' } } }
      )
    });

    expect((result.text as Record<string, unknown>).normal).toStrictEqual({
      $type: 'color',
      $value: [
        { value: '#000', features: { 'color-scheme': 'light' } },
        { value: '{palette.white}', features: { 'color-scheme': 'dark' } }
      ]
    });
    expect(result.theemoDtcg).toBeUndefined();
  });

  test('keeps tokens scalar when no modifier changes them', () => {
    const base = { color: { brand: { $type: 'color', $value: '#f00' } } };
    const result = interpret({
      ...structuredClone(base),
      ...namespace({ theme: { light: structuredClone(base), dark: structuredClone(base) } })
    });

    expect((result.color as Record<string, unknown>).brand).toStrictEqual(base.color.brand);
  });

  test('adds entries for options declared in the document but authored nowhere', () => {
    const result = interpret({
      spacing: { density: { $type: 'number', $value: 1 } },
      ...namespace(
        { density: { spacious: { spacing: { density: { $type: 'number', $value: 1.2 } } } } },
        {
          modifiers: {
            density: { contexts: { comfortable: [], spacious: [] }, default: 'comfortable' }
          }
        }
      )
    });

    expect((result.spacing as Record<string, unknown>).density).toStrictEqual({
      $type: 'number',
      $value: [
        { value: 1, features: { density: 'comfortable' } },
        { value: 1.2, features: { density: 'spacious' } }
      ]
    });
  });

  test('combines options of multiple varying modifiers', () => {
    const result = interpret({
      text: { normal: { $type: 'color', $value: 'a' } },
      ...namespace({
        'color-scheme': {
          light: { text: { normal: { $type: 'color', $value: 'a' } } },
          dark: { text: { normal: { $type: 'color', $value: 'd' } } }
        },
        density: {
          comfortable: { text: { normal: { $type: 'color', $value: 'a' } } },
          compact: { text: { normal: { $type: 'color', $value: 'c' } } }
        }
      })
    });

    expect((result.text as Record<string, unknown>).normal).toMatchObject({
      $value: [
        { value: 'a', features: { 'color-scheme': 'light', density: 'comfortable' } },
        { value: 'c', features: { 'color-scheme': 'light', density: 'compact' } },
        // density comes after color-scheme in the namespace order, the
        // resolutionOrder last-wins rule makes its value override dark
        { value: 'a', features: { 'color-scheme': 'dark', density: 'comfortable' } },
        { value: 'c', features: { 'color-scheme': 'dark', density: 'compact' } }
      ]
    });
  });

  test('records modifier names verbatim, without theemo feature mapping', () => {
    const result = interpret({
      text: { normal: { $type: 'color', $value: 'a' } },
      ...namespace({
        theme: {
          light: { text: { normal: { $type: 'color', $value: 'a' } } },
          dark: { text: { normal: { $type: 'color', $value: 'd' } } }
        }
      })
    });

    expect((result.text as Record<string, unknown>).normal).toMatchObject({
      $value: [
        { value: 'a', features: { theme: 'light' } },
        { value: 'd', features: { theme: 'dark' } }
      ]
    });
  });

  test('keeps transforms of constrained entries and moves extension transforms onto plain values', () => {
    const result = interpret({
      palette: {
        base: { $type: 'color', $value: '{color.red}' },
        ramp: {
          $type: 'color',
          $value: '{palette.base}',
          $extensions: { 'io.theemo': { transforms: { lightness: -40 } } }
        }
      },
      ...namespace({
        density: {
          comfortable: {
            palette: {
              base: { $type: 'color', $value: '{color.red}' }
            }
          },
          compact: {
            palette: {
              base: {
                $type: 'color',
                $value: '{color.blue}',
                $extensions: { 'io.theemo': { transforms: { alpha: -10 } } }
              }
            }
          }
        }
      })
    });

    expect((result.palette as Record<string, unknown>).ramp).toStrictEqual({
      $type: 'color',
      $value: { value: '{palette.base}', transforms: { lightness: -40 } },
      $extensions: { 'io.theemo': { transforms: { lightness: -40 } } }
    });
    expect((result.palette as Record<string, unknown>).base).toStrictEqual({
      $type: 'color',
      $value: [
        { value: '{color.red}', features: { density: 'comfortable' } },
        { value: '{color.blue}', transforms: { alpha: -10 }, features: { density: 'compact' } }
      ]
    });
  });

  test('seeds tokens that are declared only in modifier files', () => {
    const result = interpret({
      color: { brand: { $type: 'color', $value: '#f00' } },
      ...namespace(
        {
          'color-scheme': {
            light: {},
            dark: {
              color: { extra: { $type: 'color', $value: '#00f' } }
            }
          }
        },
        { modifiers: { 'color-scheme': { contexts: { light: [], dark: [] }, default: 'light' } } }
      )
    });

    expect((result.color as Record<string, unknown>).extra).toStrictEqual({
      $type: 'color',
      $value: [
        { value: '#00f', features: { 'color-scheme': 'light' } },
        { value: '#00f', features: { 'color-scheme': 'dark' } }
      ]
    });
  });

  test('derives seeded token types from group declarations in modifier files', () => {
    const result = interpret({
      ...namespace({
        'color-scheme': {
          light: {},
          dark: {
            color: {
              $type: 'color',
              extra: { $value: '#00f' }
            }
          }
        }
      })
    });

    expect((result.color as Record<string, unknown>).extra).toMatchObject({
      $type: 'color',
      $value: [
        { value: '#00f', features: { 'color-scheme': 'light' } },
        { value: '#00f', features: { 'color-scheme': 'dark' } }
      ]
    });
  });
});
