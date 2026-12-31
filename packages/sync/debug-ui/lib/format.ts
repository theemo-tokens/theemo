const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/iu;

/**
 * Whether a serialized value looks like a CSS color, so the UI can paint a
 * swatch for it.
 */
export function isColor(value: unknown): value is string {
  return typeof value === 'string' && COLOR.test(value);
}

/**
 * Display value for diff chips: strings unquoted, everything else as JSON.
 */
export function displayValue(value: string | undefined): string {
  if (value === undefined) {
    return '—';
  }

  const text = value.length > 80 ? `${value.slice(0, 77)}…` : value;

  try {
    const parsed: unknown = JSON.parse(text);

    if (typeof parsed === 'object' && parsed !== null) {
      return text;
    }

    return String(parsed);
  } catch {
    return text;
  }
}

/**
 * `14:23:05.123` from epoch millis.
 */
export function formatTime(millis: number): string {
  return new Date(millis).toLocaleTimeString(undefined, { hour12: false });
}

/**
 * Pretty JSON for the state panels: the entire object.
 */
export function pretty(value: unknown): string {
  if (value === undefined) {
    return '(undefined)';
  }

  return JSON.stringify(value, undefined, 2);
}
