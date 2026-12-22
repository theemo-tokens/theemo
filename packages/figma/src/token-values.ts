import { colord } from 'colord';

import type { ColorValue } from '@theemo/tokens';

import type { RGB, RGBA } from './-figma-variable-types.js';
import type { ColorConfig } from './config.js';

function rgbTo255(value: RGB | RGBA): RGB | RGBA {
  return {
    ...value,
    r: value.r * 255,
    g: value.g * 255,
    b: value.b * 255
  };
}

export function parseColorValue(value: string | RGB | RGBA, config: ColorConfig): ColorValue {
  const color = colord(typeof value === 'object' ? rgbTo255(value) : value);

  if (color.alpha() === 1) {
    switch (config.color) {
      case 'hsl': {
        return color.toHslString();
      }

      case 'rgb': {
        return color.toRgbString();
      }

      default:
      case 'hex': {
        return color.toHex();
      }
    }
  } else {
    switch (config.colorAlpha) {
      case 'hsl': {
        return color.toHslString();
      }

      default:
      case 'rgb': {
        return color.toRgbString();
      }
    }
  }
}
