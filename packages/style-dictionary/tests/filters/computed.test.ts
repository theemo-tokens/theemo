import { expect, test } from 'vitest';

import { toTransformedToken } from '../-utils';
import { isComputedToken, isNoComputedToken } from '../../src';

test('isComputedToken()', () => {
  expect(
    isComputedToken(
      toTransformedToken({
        $value: {
          value: '#ee00aa',
          transforms: {
            alpha: -10
          }
        }
      })
    )
  ).toBeTruthy();

  expect(
    isComputedToken(
      toTransformedToken({
        $value: '#ee00aa'
      })
    )
  ).toBeFalsy();
});

test('isNoComputedToken()', () => {
  expect(
    isNoComputedToken(
      toTransformedToken({
        $value: {
          value: '#ee00aa',
          transforms: {
            alpha: -10
          }
        }
      })
    )
  ).toBeFalsy();

  expect(
    isNoComputedToken(
      toTransformedToken({
        $value: '#ee00aa'
      })
    )
  ).toBeTruthy();
});
