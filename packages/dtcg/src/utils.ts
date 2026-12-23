/**
 * Minimal typing of the `io.theemo` extensions entry, as written by the
 * `dtcgWriter` and read back by the `dtcgReader`.
 */
export interface TheemoExtensions {
  /**
   * Constrained values which could not be expressed through resolver
   * modifiers (e.g. scope constraints, or multi-feature constraints).
   */
  constraints?: TheemoExtensionConstraint[];
  /**
   * The transforms of a computed value
   *
   * @see [Computed Values](https://theemo.io/design-tokens/internals)
   */
  computed?: { transforms: Record<string, number> };
  /**
   * Custom data provided by `dataForToken()`
   */
  data?: Record<string, unknown>;
  /**
   * Typography sub-values which the DTCG spec does not define (e.g.
   * `textTransform`).
   */
  typography?: Record<string, unknown>;
}

export interface TheemoExtensionConstraint {
  value?: unknown;
  features?: Record<string, string | string[]>;
  scope?: string;
  /**
   * Transforms of the constrained value, when it is computed
   */
  computed?: { transforms: Record<string, number> };
}

/**
 * Shape of a design token, as found in a DTCG format file.
 */
export interface DtcgTokenJson {
  $value?: unknown;
  $type?: string;
  $description?: string;
  $deprecated?: string | boolean;
  $extensions?: Record<string, unknown>;
}

const ALIAS_RE = /^\{[^{}]+\}$/;
const DIMENSION_RE = /^(-?\d*\.?\d+)(px|em|rem)$/;
const DURATION_RE = /^(-?\d*\.?\d+)(ms|s)$/;

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Matches a DTCG alias (reference), e.g. `{color.brand}`
 *
 * @see [Aliases](https://www.designtokens.org/tr/2025.10/format/#aliases-references)
 */
export function isAlias(value: unknown): value is string {
  return typeof value === 'string' && ALIAS_RE.test(value);
}

export function round(value: number, digits = 6): number {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;

  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * `"16px"` becomes `{ value: 16, unit: "px" }`, numbers are interpreted as
 * the given default unit. Aliases pass through untouched.
 */
export function toDtcgDimension(value: unknown, defaultUnit: 'px' | 'em' | 'rem' = 'px'): unknown {
  if (isAlias(value)) {
    return value;
  }

  if (typeof value === 'number') {
    return { value, unit: defaultUnit };
  }

  if (typeof value === 'string') {
    const match = DIMENSION_RE.exec(value);

    if (match) {
      return { value: Number(match[1]), unit: match[2] };
    }

    if (value.trim() !== '' && !Number.isNaN(Number(value))) {
      return { value: Number(value), unit: defaultUnit };
    }
  }

  return value;
}

/**
 * `"200ms"` becomes `{ value: 200, unit: "ms" }`.
 */
export function toDtcgDuration(value: unknown): unknown {
  if (isAlias(value)) {
    return value;
  }

  if (typeof value === 'number') {
    return { value, unit: 'ms' };
  }

  if (typeof value === 'string') {
    const match = DURATION_RE.exec(value);

    if (match) {
      return { value: Number(match[1]), unit: match[2] };
    }

    if (value.trim() !== '' && !Number.isNaN(Number(value))) {
      return { value: Number(value), unit: 'ms' };
    }
  }

  return value;
}

/**
 * `{ value: 16, unit: "px" }` becomes `"16px"`.
 */
export function toTheemoDimension(value: unknown): unknown {
  if (isAlias(value) || typeof value === 'string' || typeof value === 'number') {
    return value;
  }

  if (isObject(value) && typeof value.value === 'number' && typeof value.unit === 'string') {
    return `${value.value}${value.unit}`;
  }

  return value;
}
