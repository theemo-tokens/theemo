import { describe, expect, test } from 'vitest';

import { transformTokenValue } from '../../src';

import type { ColorToken, Token } from '../../src';

describe('transformTokenValue', () => {
  test('applies the lightness transform of palette.brand.100', () => {
    const token: ColorToken = {
      name: 'palette.brand.100',
      $type: 'color',
      $value: { value: '#e41b1b', transforms: { lightness: -40 } }
    };

    expect(transformTokenValue(token)).toBe(token);
    expect(token.$value).toBe('#2e0505');
  });

  test('applies the alpha transform of intent.action.disabled.background', () => {
    const token: ColorToken = {
      name: 'intent.action.disabled.background',
      $type: 'color',
      $value: { value: '#2a50d5', transforms: { alpha: -35 } }
    };

    transformTokenValue(token);
    expect(token.$value).toBe('rgba(42, 80, 213, 0.65)');
  });

  test('resolves every computed variant of an array value', () => {
    // a color token whose computed value appears as an array, like the
    // arrays resolved through the value/resolve-constraint transform
    const token: ColorToken = {
      name: 'palette.brand',
      $type: 'color',
      $value: [
        { value: '#e41b1b', transforms: { lightness: -40 } },
        { value: '#e41b1b', transforms: { lightness: -30 } }
      ]
    };

    transformTokenValue(token);
    expect(token.$value).toStrictEqual([{ value: '#2e0505' }, { value: '#5b0b0b' }]);
  });

  test('leaves a plain color reference untouched', () => {
    const token: ColorToken = {
      name: 'palette.brand.500',
      $type: 'color',
      $value: '{palette.brand.red}'
    };

    expect(transformTokenValue(token)).toBe(token);
    expect(token.$value).toBe('{palette.brand.red}');
  });

  test('leaves a static color untouched', () => {
    const token: ColorToken = {
      name: 'palette.brand.red',
      $type: 'color',
      $value: '#e41b1b'
    };

    transformTokenValue(token);
    expect(token.$value).toBe('#e41b1b');
  });

  test('leaves a constrained light/dark array untouched', () => {
    const token: ColorToken = {
      name: 'intent.action.background',
      $type: 'color',
      $value: [
        { value: '#2a50d5', features: { 'color-scheme': 'light' } },
        { value: '#2a50d5', features: { 'color-scheme': 'dark' } }
      ]
    };

    transformTokenValue(token);
    expect(token.$value).toStrictEqual([
      { value: '#2a50d5', features: { 'color-scheme': 'light' } },
      { value: '#2a50d5', features: { 'color-scheme': 'dark' } }
    ]);
  });

  test('leaves a non-color token untouched', () => {
    const token: Token = {
      name: 'spacing.density',
      $type: 'number',
      $value: [
        { value: 1, features: { density: 'comfortable' } },
        { value: 1.2, features: { density: 'spacious' } },
        { value: 0.8, features: { density: 'compact' } }
      ]
    };

    transformTokenValue(token);
    expect(token.$value).toStrictEqual([
      { value: 1, features: { density: 'comfortable' } },
      { value: 1.2, features: { density: 'spacious' } },
      { value: 0.8, features: { density: 'compact' } }
    ]);
  });
});
