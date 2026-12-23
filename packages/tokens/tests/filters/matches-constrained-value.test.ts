import { describe, expect, test } from 'vitest';

import { matchesConstrainedValue } from '../../src';

// Values are taken from real theme files and docs in the repository. The
// constraint objects mirror what platforms pass through
// packages/style-dictionary/src/filters/constraints.ts and
// packages/style-dictionary/src/transforms/value-resolve-constraint.ts.

describe('matchesConstrainedValue', () => {
  const intentBackground = [
    { value: '#2a50d5', features: { 'color-scheme': 'light' } },
    { value: '#2a50d5', features: { 'color-scheme': 'dark' } }
  ];

  const spacingDensity = [
    { value: 1, features: { density: 'comfortable' } },
    { value: 1.2, features: { density: 'spacious' } },
    { value: 0.8, features: { density: 'compact' } }
  ];

  test('light/dark array matches the light platform constraint', () => {
    expect(
      matchesConstrainedValue(intentBackground, { features: { 'color-scheme': 'light' } })
    ).toBeTruthy();
  });

  test('light/dark array matches a platform with several accepted options', () => {
    // a browser reports "light" or "dark" for the color-scheme feature
    expect(
      matchesConstrainedValue(intentBackground, { features: { 'color-scheme': ['dark'] } })
    ).toBeTruthy();
  });

  test('single entry matches an option list that contains its option', () => {
    // a platform accepting both schemes still resolves the light variant
    expect(
      matchesConstrainedValue(intentBackground[0], {
        features: { 'color-scheme': ['light', 'dark'] }
      })
    ).toBeTruthy();
  });

  test('single entry does not match an option list it is outside of', () => {
    // the spacious density variant must not be served to compact or
    // comfortable platforms
    expect(
      matchesConstrainedValue(spacingDensity[1], {
        features: { density: ['compact', 'comfortable'] }
      })
    ).toBeFalsy();
  });

  test('light/dark array does not match an option the theme never declares', () => {
    // themes/super-theemo/package.json only defines light and dark options
    expect(
      matchesConstrainedValue(intentBackground, { features: { 'color-scheme': 'blue' } })
    ).toBeFalsy();
  });

  test('light/dark array does not match a different feature', () => {
    // super-theemo defines a "density" feature, playground-theme has only
    // color-scheme on this token
    expect(
      matchesConstrainedValue(intentBackground, { features: { density: 'spacious' } })
    ).toBeFalsy();
  });

  test('dense array matches each density option', () => {
    expect(
      matchesConstrainedValue(spacingDensity, { features: { density: 'spacious' } })
    ).toBeTruthy();

    expect(
      matchesConstrainedValue(spacingDensity[2], { features: { density: 'compact' } })
    ).toBeTruthy();
  });

  test('compact entry does not match the default option of another density', () => {
    // spacing.density compact must not be resolved for the comfortable platform
    expect(
      matchesConstrainedValue(spacingDensity[0], { features: { density: 'compact' } })
    ).toBeFalsy();
  });

  test('scoped value from docs/design-tokens/theming.md matches its scope', () => {
    // the query "?scope=invert" resolves to this entry
    expect(
      matchesConstrainedValue({ value: 'lightblue', scope: 'invert' }, { scope: 'invert' })
    ).toBeTruthy();
  });

  test('scoped value does not match another scope', () => {
    expect(
      matchesConstrainedValue({ value: 'lightblue', scope: 'invert' }, { scope: 'dark' })
    ).toBeFalsy();
  });

  test('scoped value does not match a feature constraint', () => {
    // scope and features are separate kinds of constraints
    expect(
      matchesConstrainedValue(
        { value: 'lightblue', scope: 'invert' },
        { features: { 'color-scheme': 'dark' } }
      )
    ).toBeFalsy();
  });

  test('compiled array base entry without constraints never matches', () => {
    // docs/design-tokens/theming.md compiled.tokens, the "darkblue" variant
    expect(
      matchesConstrainedValue({ value: 'darkblue' }, { features: { 'color-scheme': 'dark' } })
    ).toBeFalsy();
  });

  test('computed value never matches', () => {
    // palette.brand.100 carries transforms, not constraints
    expect(
      matchesConstrainedValue(
        { value: '{palette.brand.500}', transforms: { lightness: -40 } },
        { features: { 'color-scheme': 'light' } }
      )
    ).toBeFalsy();
  });

  test('plain reference never matches', () => {
    // palette.brand.500 $value
    expect(
      matchesConstrainedValue('{palette.brand.red}', { features: { 'color-scheme': 'light' } })
    ).toBeFalsy();
  });

  test('constrained value does not match empty constraints', () => {
    // no constraint given means there is nothing to match against
    expect(
      matchesConstrainedValue({ value: '#2a50d5', features: { 'color-scheme': 'light' } }, {})
    ).toBeFalsy();
  });
});
