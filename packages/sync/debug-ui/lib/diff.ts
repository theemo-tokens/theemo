/**
 * Flatten a JSON-safe token snapshot into `path -> value` entries, used to
 * compute what a step changed.
 */
export function flatten(
  value: unknown,
  prefix = '',
  out = new Map<string, string>()
): Map<string, string> {
  if (value === null || typeof value !== 'object') {
    out.set(prefix || '.', value === undefined ? 'undefined' : JSON.stringify(value));
    return out;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      out.set(prefix || '.', '[]');
    }

    value.forEach((entry, index) => flatten(entry, `${prefix}[${index}]`, out));

    return out;
  }

  const entries = Object.entries(value as Record<string, unknown>);

  if (entries.length === 0) {
    out.set(prefix || '.', '{}');
  }

  for (const [key, entry] of entries) {
    flatten(entry, prefix ? `${prefix}.${key}` : key, out);
  }

  return out;
}

/** One field a step changed between two token snapshots. */
export interface ValueDiff {
  path: string;
  kind: 'added' | 'removed' | 'changed';
  from?: string;
  to?: string;
}

/**
 * Flattened field map of a snapshot. A missing snapshot (token not created
 * yet, or removed) is an empty set, so no bogus `.` / `undefined` row shows.
 */
function flatMap(value: unknown): Map<string, string> {
  if (value === undefined || value === null || typeof value !== 'object') {
    return new Map();
  }

  return flatten(value);
}

/**
 * The field-level difference between two token snapshots.
 *
 * @param before snapshot before the step (`undefined` = token did not exist)
 * @param after snapshot after the step (`undefined` = token was removed)
 * @returns the changed paths
 */
export function diffSnapshots(before: unknown, after: unknown): ValueDiff[] {
  const diffs: ValueDiff[] = [];
  const from = flatMap(before);
  const to = flatMap(after);

  for (const [path, value] of to) {
    const old = from.get(path);

    if (old === undefined) {
      diffs.push({ path, kind: 'added', to: value });
    } else if (old !== value) {
      diffs.push({ path, kind: 'changed', from: old, to: value });
    }
  }

  for (const [path, value] of from) {
    if (!to.has(path)) {
      diffs.push({ path, kind: 'removed', from: value });
    }
  }

  return diffs;
}
