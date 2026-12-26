import { THEEMO_EXTENSION } from '@theemo/tokens';

import { entriesOf } from './context.js';

import type { ContextualEntry, TerrazzoTransformOptions } from './context.js';
import type { TokenNormalized } from '@terrazzo/parser';

const COLOR_SCHEME = 'color-scheme';

const delta = (value: number) => (value < 0 ? `- ${Math.abs(value)}` : `+ ${value}`);

// mirrors the color/transforms transform of the style dictionary setup
function hsl(base: string, transforms: Record<string, number>): string {
  const h = transforms.hue ? `calc(h ${delta(transforms.hue)})` : 'h';
  const s = transforms.saturation ? `calc(s ${delta(transforms.saturation)})` : 's';
  const l = transforms.lightness ? `calc(l ${delta(transforms.lightness)})` : 'l';
  const a = transforms.alpha ? ` / ${(1 - Math.abs(transforms.alpha) / 100).toString()}` : '';

  return `hsl(from ${base} ${h} ${s} ${l}${a})`;
}

// turns an authored entry into a CSS value: alias references become var(),
// dimensions join value and unit, transforms wrap in hsl()
function renderEntry(entry: ContextualEntry, options: TerrazzoTransformOptions): string {
  let base: string;

  if (typeof entry.value === 'string' && /^\{[^{}]+\}$/u.test(entry.value)) {
    const id = entry.value.slice(1, -1);
    const target = options.tokensSet?.[id];

    base =
      target && options.transformAlias
        ? options.transformAlias(target)
        : `var(--${id.replaceAll('.', '-')})`;
  } else if (entry.value && typeof entry.value === 'object' && 'unit' in entry.value) {
    const dimension = entry.value as { value: string | number; unit: string };

    base = `${dimension.value}${dimension.unit}`;
  } else {
    base = String(entry.value);
  }

  return entry.transforms ? hsl(base, entry.transforms) : base;
}

function transformsOf(token: TokenNormalized): Record<string, number> | undefined {
  const theemo = token.$extensions?.[THEEMO_EXTENSION] as
    | { transforms?: Record<string, number> }
    | undefined;

  return theemo?.transforms;
}

/**
 * The css `transform` callback for `@terrazzo/plugin-css`, the counterpart of
 * the `color/transforms` and `color/css/light-dark` transforms.
 *
 * - merges annotated `light`/`dark` entries of the `color-scheme` modifier
 *   into a single `light-dark(...)` declaration
 * - wraps `io.theemo` transforms into `hsl(from ...)` functions that keep the
 *   reference intact
 * - returns `undefined` for everything else, letting plugin-css emit its own
 *   defaults (`var()` for aliases, hex colors, joined dimensions)
 *
 * @see theemoInterpreter
 */
export function transformTheemoValue(
  token: TokenNormalized,
  options: TerrazzoTransformOptions
): string | undefined {
  const entries = entriesOf(token.id);

  if (entries) {
    const light = entries.find((entry) => entry.contexts?.[COLOR_SCHEME] === 'light');
    const dark = entries.find((entry) => entry.contexts?.[COLOR_SCHEME] === 'dark');

    if (light && dark) {
      const sides = [renderEntry(light, options), renderEntry(dark, options)];

      if (sides[0] !== sides[1]) {
        return `light-dark(${sides[0]}, ${sides[1]})`;
      }
    }
  }

  const transforms = transformsOf(token);

  if (!transforms) {
    return void 0;
  }

  const first = token.aliasChain?.[0];
  const target = first && options.tokensSet?.[first];

  // literals with transforms would need build-time color math, left to the
  // default pipeline; so are unresolvable references
  if (!target || !options.transformAlias) {
    return void 0;
  }

  return hsl(options.transformAlias(target), transforms);
}
