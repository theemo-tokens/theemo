import { describe, expect, test } from 'vitest';

import { toTransformedToken } from '../-utils';
import {
  findContextValue,
  isContextualByPlatform,
  isContextualToken,
  isContextualValue,
  isNoContextualToken,
  matchesContexts
} from '../../src/filters/context.js';

const LIGHT_DARK_ENTRIES = [
  { value: 'black', contexts: { 'color-scheme': 'light' } },
  { value: 'white', contexts: { 'color-scheme': 'dark' } }
];

describe('isContextualValue()', () => {
  test('true for entries tagged with contexts', () => {
    expect(isContextualValue(LIGHT_DARK_ENTRIES)).toBeTruthy();
    expect(isContextualValue({ value: 'x', contexts: { density: 'compact' } })).toBeTruthy();
  });

  test('false for plain and other structured values', () => {
    expect(isContextualValue('black')).toBeFalsy();
    expect(isContextualValue({ value: 'x', transforms: { alpha: -1 } })).toBeFalsy();
    expect(isContextualValue([{ value: 'x' }])).toBeFalsy();
    expect(isContextualValue([])).toBeFalsy();
  });
});

describe('isContextualToken()', () => {
  test('reads the token value', () => {
    expect(isContextualToken(toTransformedToken({ value: LIGHT_DARK_ENTRIES }))).toBeTruthy();
    expect(isContextualToken(toTransformedToken({ value: 'black' }))).toBeFalsy();
    expect(isNoContextualToken(toTransformedToken({ value: 'black' }))).toBeTruthy();
  });
});

describe('matchesContexts()', () => {
  const token = toTransformedToken({ value: LIGHT_DARK_ENTRIES });

  test('matches a single context', () => {
    expect(matchesContexts(token, { 'color-scheme': 'dark' })).toBeTruthy();
    expect(matchesContexts(token, { 'color-scheme': 'nope' })).toBeFalsy();
  });

  test('matches a list of contexts', () => {
    expect(matchesContexts(token, { 'color-scheme': ['light', 'dark'] })).toBeTruthy();
    expect(matchesContexts(token, { 'color-scheme': ['nope'] })).toBeFalsy();
  });

  test('requires every modifier to match', () => {
    expect(matchesContexts(token, { 'color-scheme': 'dark', density: 'compact' })).toBeFalsy();
  });

  test('never matches non contextual values', () => {
    expect(
      matchesContexts(toTransformedToken({ value: 'black' }), { 'color-scheme': 'dark' })
    ).toBeFalsy();
  });
});

describe('findContextValue()', () => {
  test('returns the first matching entry', () => {
    expect(findContextValue(LIGHT_DARK_ENTRIES, { 'color-scheme': 'dark' })).toStrictEqual(
      LIGHT_DARK_ENTRIES[1]
    );
  });

  test('returns nothing when unmatched', () => {
    expect(findContextValue(LIGHT_DARK_ENTRIES, { density: 'compact' })).toBeUndefined();
  });
});

describe('isContextualByPlatform()', () => {
  test('uses the contexts attribute of attribute/contexts', () => {
    const token = toTransformedToken({
      value: LIGHT_DARK_ENTRIES,
      attributes: { contexts: { 'color-scheme': 'dark' } }
    });

    expect(isContextualByPlatform(token)).toBeTruthy();
  });

  test('false without platform contexts', () => {
    const token = toTransformedToken({ value: LIGHT_DARK_ENTRIES });

    expect(isContextualByPlatform(token)).toBeFalsy();
  });
});
