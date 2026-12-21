import { expect, test } from 'vitest';

import { toTransformedToken } from '../-utils';
import { copyAttributeConstraints } from '../../src/transforms/attribute-constraints';

test('copyAttributeConstraints()', () => {
  const constraints = {
    features: {
      'color-scheme': 'light'
    }
  };

  expect(
    copyAttributeConstraints(toTransformedToken({}), {
      constraints
    })
  ).toStrictEqual({ constraints });

  expect(copyAttributeConstraints(toTransformedToken({}), {})).toStrictEqual({});
});
