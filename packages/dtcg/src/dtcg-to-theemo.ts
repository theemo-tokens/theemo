import type { TokenType } from '@theemo/tokens';

import { isAlias, isObject, toTheemoDimension } from './utils';

import type { TheemoExtensions } from './utils';

/**
 * Maps a DTCG `$type` to a theemo token type.
 */
export function toTheemoType(type: string | undefined): TokenType | undefined {
  switch (type) {
    case undefined: {
      return void 0;
    }

    case 'string': {
      return 'content';
    }

    case 'border': {
      return 'stroke';
    }

    case 'boolean':
    case 'link': {
      return 'unknown';
    }

    default: {
      return type as TokenType;
    }
  }
}

function toNumber(value: unknown): unknown {
  if (isObject(value) && typeof value.value === 'number') {
    return value.value;
  }

  if (typeof value === 'string' && !isAlias(value) && !Number.isNaN(Number(value))) {
    return Number(value);
  }

  return value;
}

/**
 * DTCG color objects (and legacy CSS color strings) become CSS colors: hex for
 * opaque sRGB colors, `rgba()` when there is transparency, and the `color()`
 * function for other color spaces.
 */
export function colorToCss(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (!isObject(value) || !Array.isArray(value.components)) {
    return String(value);
  }

  const colorSpace = typeof value.colorSpace === 'string' ? value.colorSpace : 'srgb';
  const alpha = typeof value.alpha === 'number' ? value.alpha : 1;
  const components = value.components.map(Number);

  if (colorSpace !== 'srgb') {
    const args = components.map(String);

    if (alpha < 1) {
      args.push(`/ ${alpha}`);
    }

    return `color(${colorSpace} ${args.join(' ')})`;
  }

  const rgb = components.map((component) => Math.round(Math.min(Math.max(component, 0), 1) * 255));

  if (alpha >= 1) {
    if (typeof value.hex === 'string') {
      return value.hex;
    }

    return `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
  }

  return `rgba(${[...rgb, alpha].join(', ')})`;
}

function toTheemoShadow(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  const shadow: Record<string, unknown> = {
    color: colorToCss(value.color),
    offsetX: toTheemoDimension(value.offsetX),
    offsetY: toTheemoDimension(value.offsetY),
    blur: toTheemoDimension(value.blur),
    spread: toTheemoDimension(value.spread)
  };

  if (value.inset !== undefined) {
    shadow.inset = value.inset;
  }

  return shadow;
}

function toTheemoTypography(value: unknown, extensions: TheemoExtensions): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  const typography: Record<string, unknown> = {};

  for (const [key, subValue] of Object.entries(value)) {
    switch (key) {
      case 'fontSize':
      case 'letterSpacing': {
        typography[key] = toTheemoDimension(subValue);
        break;
      }

      case 'fontFamily': {
        typography[key] = Array.isArray(subValue) ? subValue.join(', ') : subValue;
        break;
      }

      default: {
        typography[key] = subValue;
      }
    }
  }

  return { ...typography, ...extensions.typography };
}

function toTheemoTransition(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  const timingFunction = Array.isArray(value.timingFunction)
    ? value.timingFunction.map((point) => toNumber(point))
    : value.timingFunction;

  return {
    duration: toTheemoDimension(value.duration),
    delay: toTheemoDimension(value.delay),
    timingFunction
  };
}

function toTheemoStrokeStyle(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  return {
    dashArray: Array.isArray(value.dashArray)
      ? value.dashArray.map((dash) => toTheemoDimension(dash))
      : value.dashArray,
    lineCap: value.lineCap
  };
}

function toTheemoStroke(value: unknown): unknown {
  if (isAlias(value) || !isObject(value)) {
    return value;
  }

  return {
    color: colorToCss(value.color),
    width: toTheemoDimension(value.width),
    style: toTheemoStrokeStyle(value.style)
  };
}

/**
 * Converts a raw DTCG value (as authored in the file) into its theemo
 * representation.
 *
 * @param type the DTCG `$type` of the token
 * @param value the raw `$value`
 * @param extensions the `io.theemo` extensions, used to restore data which the
 *   spec cannot express (e.g. `textTransform`)
 * @returns the theemo value
 */
export function toTheemoValue(
  type: string | undefined,
  value: unknown,
  extensions: TheemoExtensions = {}
): unknown {
  if (isAlias(value)) {
    return value;
  }

  switch (type) {
    case 'color': {
      return colorToCss(value);
    }

    case 'dimension': {
      return toTheemoDimension(value);
    }

    case 'duration': {
      return toTheemoDimension(value);
    }

    case 'shadow': {
      return Array.isArray(value)
        ? (value as unknown[]).map((shadow) => toTheemoShadow(shadow))
        : toTheemoShadow(value);
    }

    case 'gradient': {
      return Array.isArray(value)
        ? (value as unknown[]).map((stop) =>
            isAlias(stop) || !isObject(stop)
              ? stop
              : { color: colorToCss(stop.color), position: toNumber(stop.position) }
          )
        : value;
    }

    case 'typography': {
      return toTheemoTypography(value, extensions);
    }

    case 'transition': {
      return toTheemoTransition(value);
    }

    case 'border': {
      return toTheemoStroke(value);
    }

    case 'strokeStyle': {
      return toTheemoStrokeStyle(value);
    }

    default: {
      return value;
    }
  }
}
