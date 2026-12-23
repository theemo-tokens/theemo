import { colord } from 'colord';

import { isComputedValue, isConstrainedValue } from '@theemo/tokens';

import { isAlias, isObject, round, toDtcgDimension, toDtcgDuration } from './utils';

import type { TheemoExtensions } from './utils';

/**
 * Maps a theemo token type to the DTCG `$type` used to store it.
 *
 * `content` becomes `string`, and `stroke` becomes `border` (the DTCG type).
 * Types unknown to DTCG are omitted.
 */
export function toDtcgType(type: string | undefined): string | undefined {
  switch (type) {
    case 'content': {
      return 'string';
    }

    case 'stroke': {
      return 'border';
    }

    case 'unknown': {
      return void 0;
    }

    default: {
      return type;
    }
  }
}

function colorToDtcg(color: ReturnType<typeof colord>): Record<string, unknown> {
  const { r, g, b, a } = color.toRgb();
  const dtcg: Record<string, unknown> = {
    colorSpace: 'srgb',
    components: [round(r / 255), round(g / 255), round(b / 255)]
  };

  if (a < 1) {
    dtcg.alpha = round(a, 4);
  }

  // the hex fallback must stay opaque, transparency lives in `alpha`
  dtcg.hex = color.alpha(1).toHex().toLowerCase();

  return dtcg;
}

function toDtcgColor(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    if (typeof value === 'string') {
      const color = colord(value);

      return color.isValid() ? colorToDtcg(color) : value;
    }

    return value;
  }

  // already a DTCG color object (e.g. hand written)
  if ('colorSpace' in value || 'components' in value) {
    return value;
  }

  return value;
}

function toDtcgShadow(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  const shadow: Record<string, unknown> = {
    color: toDtcgColor(value.color),
    offsetX: toDtcgDimension(value.offsetX),
    offsetY: toDtcgDimension(value.offsetY),
    blur: toDtcgDimension(value.blur),
    spread: toDtcgDimension(value.spread)
  };

  if (value.inset !== undefined) {
    shadow.inset = value.inset;
  }

  return shadow;
}

function toDtcgTypography(value: unknown, extensions: TheemoExtensions): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  const typography: Record<string, unknown> = {};
  const extra: Record<string, unknown> = {};

  for (const [key, subValue] of Object.entries(value)) {
    switch (key) {
      case 'fontSize':
      case 'letterSpacing': {
        typography[key] = toDtcgDimension(subValue);
        break;
      }

      case 'textTransform': {
        extra[key] = subValue;
        break;
      }

      default: {
        typography[key] = subValue;
      }
    }
  }

  if (Object.keys(extra).length > 0) {
    extensions.typography = { ...extensions.typography, ...extra };
  }

  return typography;
}

function toDtcgTransition(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  return {
    duration: toDtcgDuration(value.duration),
    delay: toDtcgDuration(value.delay),
    timingFunction: value.timingFunction
  };
}

function toDtcgStrokeStyle(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  return {
    dashArray: Array.isArray(value.dashArray)
      ? value.dashArray.map((dash) => toDtcgDimension(dash))
      : value.dashArray,
    lineCap: value.lineCap
  };
}

function toDtcgBorder(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  return {
    color: toDtcgColor(value.color),
    width: toDtcgDimension(value.width),
    style: toDtcgStrokeStyle(value.style)
  };
}

/**
 * Converts a theemo token value to its DTCG representation.
 *
 * Side-effectful by design: entries added to the given `extensions` object are
 * stored within `$extensions["io.theemo"]` of the token, for information that
 * the DTCG spec cannot express (e.g. `textTransform` within typography).
 */
export function toDtcgValue(
  type: string | undefined,
  value: unknown,
  extensions: TheemoExtensions
): unknown {
  if (isComputedValue(value as never)) {
    const { value: inner, transforms } = value as {
      value: unknown;
      transforms: Record<string, number>;
    };

    extensions.computed = { transforms };

    return toDtcgValue(type, inner, extensions);
  }

  if (isConstrainedValue(value as never)) {
    // the writer resolves constrained values through modifiers before
    // conversion, this is only a last resort for single values
    return toDtcgValue(type, (value as { value: unknown }).value, extensions);
  }

  if (isAlias(value)) {
    return value;
  }

  switch (type) {
    case 'color': {
      return toDtcgColor(value);
    }

    case 'dimension': {
      return toDtcgDimension(value);
    }

    case 'duration': {
      return toDtcgDuration(value);
    }

    case 'shadow': {
      return Array.isArray(value)
        ? (value as unknown[]).map((shadow) => toDtcgShadow(shadow))
        : toDtcgShadow(value);
    }

    case 'gradient': {
      return Array.isArray(value)
        ? (value as unknown[]).map((stop) =>
            isAlias(stop) || !isObject(stop)
              ? stop
              : { color: toDtcgColor(stop.color), position: stop.position }
          )
        : value;
    }

    case 'typography': {
      return toDtcgTypography(value, extensions);
    }

    case 'transition': {
      return toDtcgTransition(value);
    }

    case 'stroke': {
      return toDtcgBorder(value);
    }

    case 'strokeStyle': {
      return toDtcgStrokeStyle(value);
    }

    default: {
      return value;
    }
  }
}
