import { colord } from 'colord';

import type { ComputedValue } from '../constraints';
import type { ColorTransform } from '../transforms';
import type { ColorValue } from '../values';

/**
 * Turns a color value into a CSS color string.
 *
 * DTCG color objects are converted the same way the `@theemo/dtcg` reader does:
 * sRGB components become an `rgb()` color, other color spaces become a
 * `color()` function.
 */
function toCssColor(value: ColorValue): string {
  if (typeof value === 'string') {
    return value;
  }

  const components = value.components.map(Number);

  if (value.colorSpace !== 'srgb') {
    return `color(${value.colorSpace} ${components.map(String).join(' ')})`;
  }

  const rgb = components.map((component) => Math.round(Math.min(Math.max(component, 0), 1) * 255));

  if (typeof value.alpha === 'number' && value.alpha < 1) {
    return `rgba(${[...rgb, value.alpha].join(', ')})`;
  }

  return `rgb(${rgb.join(', ')})`;
}

function applyColorTransforms(value: ColorValue, transforms: ColorTransform): string {
  let color = colord(toCssColor(value));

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
 * The result is always a CSS color string (`hex` or `rgba()`).
 *
 * @param value the token value
 * @returns the transformed token value
 */
export function transformColorValue(value: ComputedValue<'color'>): string {
  return applyColorTransforms(value.value, value.transforms);
}
