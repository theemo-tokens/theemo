import { describe, expect, test } from 'vitest';

import { isComputedValue } from '../../src';

// Values are taken from real theme files in the repository.

describe('isComputedValue', () => {
  test('computed color value', () => {
    // palette.brand.100, reference resolved before the transform runs
    expect(
      isComputedValue({
        value: '{palette.brand.500}',
        transforms: { lightness: -40 }
      })
    ).toBeTruthy();

    // intent.action.disabled.background
    expect(
      isComputedValue({
        value: '{intent.action.base.background}',
        transforms: { alpha: -35 }
      })
    ).toBeTruthy();
  });

  test('computed variants resolved as an array', () => {
    // matches the array form that packages/style-dictionary/src/transforms/
    // value-resolve-constraint.ts hands to isComputedValue after resolving
    // constraints, base color from testing/playground-theme/tokens/intents.json
    expect(
      isComputedValue([
        { value: '#2a50d5', transforms: { lightness: 30 } },
        { value: '#2a50d5', transforms: { lightness: -30 } }
      ])
    ).toBeTruthy();
  });

  test('mixed computed values are not considered computed', () => {
    expect(
      // @ts-expect-error this is an invalid type
      isComputedValue([{ value: '#2a50d5' }, { value: '#2a50d5', transforms: { lightness: -30 } }])
    ).toBeFalsy();
  });

  test('light/dark constrained array is not computed', () => {
    expect(
      isComputedValue([
        { value: '#2a50d5', features: { 'color-scheme': 'light' } },
        { value: '#2a50d5', features: { 'color-scheme': 'dark' } }
      ])
    ).toBeFalsy();
  });

  test('mixed constrained values are not computed', () => {
    // the first entry has neither transforms nor constraints, so the array
    // is not fully computed
    expect(
      isComputedValue([
        { value: 'darkblue' },
        { value: 'lightblue', features: { 'color-scheme': 'dark' } },
        { value: 'lightblue', scope: 'invert' }
      ])
    ).toBeFalsy();
  });

  test('plain color reference is not computed', () => {
    // palette.brand.500
    expect(isComputedValue('{palette.brand.red}')).toBeFalsy();
  });

  test('plain color is not computed', () => {
    // palette.brand.red
    expect(isComputedValue('#e41b1b')).toBeFalsy();
  });

  test('constrained value is not computed', () => {
    expect(isComputedValue({ value: 1, features: { density: 'comfortable' } })).toBeFalsy();
  });
});
