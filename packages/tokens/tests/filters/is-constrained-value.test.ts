import { describe, expect, test } from 'vitest';

import { isConstrainedValue } from '../../src';

// Values are taken from real theme files and docs in the repository.

describe('isConstrainedValue', () => {
  test('feature constrained color value', () => {
    // intent.action.background entries
    expect(
      isConstrainedValue({ value: '#2a50d5', features: { 'color-scheme': 'light' } })
    ).toBeTruthy();
  });

  test('feature constrained for multiple values', () => {
    // intent.action.background $value
    expect(
      isConstrainedValue([
        { value: '#2a50d5', features: { 'color-scheme': 'light' } },
        { value: '#2a50d5', features: { 'color-scheme': 'dark' } }
      ])
    ).toBeTruthy();

    // spacing.density $value
    expect(
      isConstrainedValue([
        { value: 1, features: { density: 'comfortable' } },
        { value: 1.2, features: { density: 'spacious' } },
        { value: 0.8, features: { density: 'compact' } }
      ])
    ).toBeTruthy();
  });

  test('array of references with constraints', () => {
    // intent.action.border $value
    expect(
      isConstrainedValue([
        { value: '{intent.action.background}', features: { 'color-scheme': 'light' } },
        { value: '{intent.action.background}', features: { 'color-scheme': 'dark' } }
      ])
    ).toBeTruthy();
  });

  test('single scoped value is constrained', () => {
    // intent-action-base-background $value with the "invert" scope
    expect(isConstrainedValue({ value: 'lightblue', scope: 'invert' })).toBeTruthy();
  });

  test('multiple values are only constrained, when all values are constrained', () => {
    // the array mixes an unconstrained base value with constrained variants,
    // so isConstrainedValue is false for the whole array
    expect(
      isConstrainedValue([
        { value: 'darkblue' },
        { value: 'lightblue', features: { 'color-scheme': 'dark' } },
        { value: 'lightblue', scope: 'invert' }
      ])
    ).toBeFalsy();
  });

  test('computed value are not constrained', () => {
    // palette.brand.100 has transforms, but no features or scope
    expect(
      isConstrainedValue({ value: '{palette.brand.500}', transforms: { lightness: -40 } })
    ).toBeFalsy();
  });

  test('plain color is not constrained', () => {
    // palette.brand.red $value
    expect(isConstrainedValue('#e41b1b')).toBeFalsy();
  });

  test('plain reference is not constrained', () => {
    // palette.brand.500 $value
    expect(isConstrainedValue('{palette.brand.red}')).toBeFalsy();
  });

  test('plain number is not constrained', () => {
    // sizing.ratio $value from themes/super-theemo/tokens/sizing.json
    expect(isConstrainedValue(1.3)).toBeFalsy();
  });
});
