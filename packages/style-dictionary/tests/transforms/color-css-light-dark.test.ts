import { expect, test } from 'vitest';

import { toTransformedToken } from '../-utils';
import { transformColorLightDark } from '../../src/transforms/color-css-light-dark';

test('transformColorLightDark()', () => {
  expect(
    transformColorLightDark(
      toTransformedToken({
        $value: [
          {
            value: 'white',
            features: {
              'color-scheme': 'dark'
            }
          },
          {
            value: 'black',
            features: {
              'color-scheme': 'light'
            }
          }
        ]
      })
    )
  ).toBe('light-dark(black, white)');

  expect(
    transformColorLightDark(
      toTransformedToken({
        $value: [
          {
            value: 'white',
            features: {
              'color-scheme': 'dark'
            }
          }
        ]
      })
    )
  ).toBe('');
});

test('transformColorLightDark() reads the entries the dtcg interpreter wrote', () => {
  expect(
    transformColorLightDark(
      toTransformedToken({
        $value: [
          {
            value: '{palette.letters.dark}',
            features: {
              'color-scheme': 'light'
            }
          },
          {
            value: '{palette.letters.light}',
            features: {
              'color-scheme': 'dark'
            }
          }
        ]
      })
    )
  ).toBe('light-dark({palette.letters.dark}, {palette.letters.light})');

  expect(
    transformColorLightDark(
      toTransformedToken({
        $value: [
          {
            value: 'white',
            features: {
              theme: 'dark'
            }
          },
          {
            value: 'black',
            features: {
              theme: 'light'
            }
          }
        ]
      })
    )
  ).toBe('');
});
