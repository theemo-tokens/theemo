import { EffectType } from 'figma-api';

import type {
  DimensionValue,
  ShadowValue,
  ShadowValueSingular,
  TextTransformValue,
  TokenType,
  TypographyValue
} from '@theemo/tokens';

import { parseColorValue } from './token-values.js';

import type { RGBA } from './-figma-variable-types.js';
import type { ColorConfig } from './config.js';
import type { Effect, Style, TextCase, TypeStyle } from 'figma-api';

export interface StyleColor extends RGBA {
  visible: boolean;
}

export interface StyleShadow {
  inner: boolean;
  x: number;
  y: number;
  radius: number;
  color: StyleColor;
}

export function getTypefromStyle(style: Style): TokenType | undefined {
  // 'FILL' | 'STROKE' | 'TEXT' | 'EFFECT' | 'GRID'
  const type = style.styleType;

  switch (type.toLowerCase()) {
    case 'fill':
    case 'stroke': {
      return 'color';
    }

    case 'effect': {
      return 'shadow';
    }

    case 'text': {
      return 'typography';
    }
  }

  return undefined;
}

export function getDimension(value: number | string, unit: string): DimensionValue {
  // parseFloat is deliberate: strings may carry units ("12px") and Number() would yield NaN
  // eslint-disable-next-line unicorn/prefer-number-coercion
  const val = typeof value === 'string' ? Number.parseFloat(value) : value;

  return val === 0 ? '0' : `${val.toString()}${unit}`;
}

export function parseColorFromStyle(color: StyleColor, config: ColorConfig): string {
  if (!color.visible) {
    return 'transparent';
  }

  return parseColorValue(color, config);
}

export function parseShadowsFromStyle(effects: Effect[], config: ColorConfig): ShadowValue {
  const shadows: ShadowValueSingular[] = [];

  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  for (const effect of effects) {
    if (
      effect.visible &&
      (effect.type === EffectType.DROP_SHADOW || effect.type === EffectType.INNER_SHADOW)
    ) {
      shadows.push({
        // inner: effect.type === EffectType.INNER_SHADOW,
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        color: parseColorFromStyle({ ...effect.color, visible: true }, config),
        offsetX: getDimension(effect.offset?.x ?? 0, 'px'),
        offsetY: getDimension(effect.offset?.y ?? 0, 'px'),
        blur: getDimension(effect.radius, 'px'),
        spread: getDimension(effect.spread ?? 0, 'px')
      });
    }
  }

  return shadows.length === 1 ? shadows[0] : shadows;
}

function parseTextTransform(textCase: TextCase): TextTransformValue {
  switch (textCase) {
    /* eslint-disable @typescript-eslint/no-unsafe-enum-comparison */
    case 'UPPER': {
      return 'uppercase';
    }

    case 'LOWER': {
      return 'lowercase';
    }

    case 'TITLE':
    case 'SMALL_CAPS':
    case 'SMALL_CAPS_FORCED': {
      return 'capitalize';
    }

    case 'ORIGINAL': {
      return 'none';
    }

    default: {
      return 'none';
    }

    /* eslint-enable @typescript-eslint/no-unsafe-enum-comparison */
  }
}

export function parseTypographyFromStyle(text: TypeStyle): TypographyValue {
  return {
    fontFamily: text.fontFamily,
    fontSize: getDimension(text.fontSize, 'px'),
    fontWeight: text.fontWeight,
    letterSpacing: getDimension(text.letterSpacing, 'px'),
    lineHeight: Number((text.lineHeightPx / text.fontSize).toFixed(2)),
    textTransform: text.textCase ? parseTextTransform(text.textCase) : 'none'
  };
}
