import { describe, expect, test } from 'vitest';

import { transformColorValue } from '../../src';

describe('transformColorValue', () => {
  test('hue transform', () => {
    expect(transformColorValue({ value: '#f00', transforms: { hue: 180 } })).toBe('#ff0800');
  });

  test('lightness transform', () => {
    expect(transformColorValue({ value: '#e41b1b', transforms: { lightness: -40 } })).toBe(
      '#2e0505'
    );

    expect(transformColorValue({ value: '#e41b1b', transforms: { lightness: -30 } })).toBe(
      '#5b0b0b'
    );
  });

  test('positive lightness transform', () => {
    expect(transformColorValue({ value: '#e41b1b', transforms: { lightness: 10 } })).toBe(
      '#e94949'
    );
  });

  test('alpha transform from', () => {
    expect(transformColorValue({ value: '#e41b1b', transforms: { alpha: -35 } })).toBe(
      'rgba(228, 27, 27, 0.65)'
    );
  });

  test('lightness transform on the playground intent color', () => {
    expect(transformColorValue({ value: '#2a50d5', transforms: { lightness: -30 } })).toBe(
      '#112055'
    );
  });

  test('transforms a DTCG color object', () => {
    expect(
      transformColorValue({
        value: { colorSpace: 'srgb', components: [0.894118, 0.105882, 0.105882], hex: '#e41b1b' },
        transforms: { lightness: -40 }
      })
    ).toBe('#2e0505');
  });

  test('keeps a transparent DTCG color object transparent', () => {
    expect(
      transformColorValue({
        value: { colorSpace: 'srgb', components: [0.894118, 0.105882, 0.105882], alpha: 0.5 },
        transforms: {}
      })
    ).toBe('rgba(228, 27, 27, 0.5)');
  });

  test('empty transforms return the color unchanged', () => {
    expect(transformColorValue({ value: '#e41b1b', transforms: {} })).toBe('#e41b1b');
  });
});
