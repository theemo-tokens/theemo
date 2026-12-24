import { expect, test } from 'vitest';

import { toTransformedToken } from '../-utils';
import { copyAttributeContexts } from '../../src/transforms/attribute-contexts';
import { resolveValueContext } from '../../src/transforms/value-resolve-context';

const ENTRIES = [
  { value: 1, contexts: { density: 'comfortable' } },
  { value: 0.8, contexts: { density: 'compact' } }
];

test('copyAttributeContexts()', () => {
  expect(
    copyAttributeContexts(toTransformedToken({ value: 'x' }), { contexts: { density: 'compact' } })
  ).toStrictEqual({
    contexts: { density: 'compact' }
  });

  expect(copyAttributeContexts(toTransformedToken({ value: 'x' }), {})).toStrictEqual({});
});

test('resolveValueContext()', () => {
  expect(
    resolveValueContext(toTransformedToken({ value: ENTRIES }), {
      contexts: { density: 'compact' }
    })
  ).toBe(0.8);

  expect(
    resolveValueContext(toTransformedToken({ value: ENTRIES }), {
      contexts: { density: 'comfortable' }
    })
  ).toBe(1);

  // unmatching contexts keep the original value
  expect(
    resolveValueContext(toTransformedToken({ value: ENTRIES }), { contexts: { density: 'nope' } })
  ).toStrictEqual(ENTRIES);

  // no platform contexts keeps the original value
  expect(resolveValueContext(toTransformedToken({ value: ENTRIES }), {})).toStrictEqual(ENTRIES);

  // single entry arrays collapse
  expect(resolveValueContext(toTransformedToken({ value: [ENTRIES[0]] }), {})).toStrictEqual(
    ENTRIES[0]
  );
});

test('resolveValueContext() keeps computed entries intact', () => {
  const entries = [
    { value: '{color.red}', transforms: { alpha: -10 }, contexts: { density: 'compact' } }
  ];

  expect(
    resolveValueContext(toTransformedToken({ value: entries }), {
      contexts: { density: 'compact' }
    })
  ).toStrictEqual(entries[0]);
});
