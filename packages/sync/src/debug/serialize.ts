/** Values that look like secrets are never handed to the debug UI */
const SECRET_KEY = /secret|password|passwd|api_?key|authorization|access_?token|private_?key/iu;

/** Serializing stops here, whatever is deeper becomes a marker string */
const MAX_DEPTH = 6;
/** Strings longer than this are cut off */
const MAX_STRING = 2000;
/** Objects keep at most this many keys */
const MAX_KEYS = 60;
/** Arrays keep at most this many items */
const MAX_ITEMS = 60;

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value) as object | null;

  return proto === null || proto === Object.prototype;
}

/**
 * Turn any value into something that survives `JSON.stringify` unchanged and
 * stays small enough for a debug UI: functions become their name, secrets are
 * redacted, cycles and huge objects are cut off.
 *
 * @param value anything
 * @returns a JSON-safe copy of it
 */
export function serializeValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'function') {
    return `[Function ${value.name || 'anonymous'}]`;
  }

  if (typeof value === 'symbol') {
    return value.toString();
  }

  if (depth >= MAX_DEPTH) {
    return '[Truncated]';
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Map) {
    return Object.fromEntries(
      [...value.entries()]
        .slice(0, MAX_ITEMS)
        .map(([key, entry]) => [String(key), serializeValue(entry, depth + 1)])
    );
  }

  if (value instanceof Set) {
    return [...value.values()].slice(0, MAX_ITEMS).map((entry) => serializeValue(entry, depth + 1));
  }

  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map((entry) => serializeValue(entry, depth + 1));

    if (value.length > MAX_ITEMS) {
      items.push(`[Truncated ${value.length - MAX_ITEMS} more items]`);
    }

    return items;
  }

  if (typeof value === 'object') {
    if (!isPlainObject(value)) {
      return `[${(value as { constructor: { name: string } }).constructor.name}]`;
    }

    const entries = Object.entries(value as Record<string, unknown>);
    const result: Record<string, unknown> = {};

    for (const [key, entry] of entries.slice(0, MAX_KEYS)) {
      if (SECRET_KEY.test(key) && typeof entry === 'string') {
        result[key] = '[redacted]';
        continue;
      }

      result[key] = serializeValue(entry, depth + 1);
    }

    if (entries.length > MAX_KEYS) {
      result['[truncated]'] = `${entries.length - MAX_KEYS} more keys`;
    }

    return result;
  }

  // every typeof case above already returned
  return '[Unserializable]';
}

/**
 * A readable, JSON-safe description of a thrown value.
 *
 * @param error whatever was thrown
 * @returns a message for the debug run
 */
export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }

  return JSON.stringify(serializeValue(error));
}

/**
 * The debug baseline of a token: the entire object. User added properties are
 * design decisions, they all show up. Values go through `serializeValue`, so
 * runaway sizes, cycles and class instances are capped rather than dropped.
 *
 * Tools that carry heavy source objects on their tokens (a Figma token still
 * holds a reference to the entire Figma file) pass a pruned snapshot
 * themselves instead of the raw token.
 *
 * @param token a token as it flows through the pipeline
 * @returns a JSON-safe snapshot of it
 */
export function tokenBaseline(token: unknown): Record<string, unknown> {
  if (typeof token !== 'object' || token === null) {
    return { value: serializeValue(token) };
  }

  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(token as Record<string, unknown>)) {
    const serialized = serializeValue(value);

    // keys carrying nothing (an unset dataForToken property, say) are skipped
    if (serialized === undefined) {
      continue;
    }

    result[key] = serialized;
  }

  return result;
}
