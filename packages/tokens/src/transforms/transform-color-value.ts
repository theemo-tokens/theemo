import { colord } from 'colord';

import type { ComputedValue } from '../constraints';
import type { ColorTransform } from '../transforms';
import type { ColorValue } from '../values';

function applyColorTransforms(value: string, transforms: ColorTransform): string {
  let color = colord(value);

  if (transforms.alpha) {
    color = color.alpha(color.alpha() + transforms.alpha / 100);
  }

  if (transforms.hue) {
    color = color.rotate(transforms.hue / 100);
  }

  if (transforms.saturation) {
    color = color.saturate(transforms.saturation / 100);
  }

  if (transforms.lightness) {
    color = color.lighten(transforms.lightness / 100);
  }

  if (color.alpha() !== 1) {
    return color.toRgbString();
  }

  return color.toHex();
}

/**
 * Apply color transformations on the token value
 *
 * @param value the token value
 * @returns the transformed token value
 */
export function transformColorValue(value: ComputedValue<'color'>): ColorValue {
  return applyColorTransforms(value.value, value.transforms);
}
