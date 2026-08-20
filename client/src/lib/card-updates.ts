function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((result, key) => {
        result[key] = canonicalize((value as Record<string, unknown>)[key]);
        return result;
      }, {});
  }
  return value;
}

function valuesEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right));
}

/**
 * Sends only fields changed in this editor. A realtime update to a different
 * field can then remain intact instead of being overwritten by a stale modal.
 */
export function getChangedCardFields<T extends Record<string, unknown>>(
  original: Record<string, unknown>,
  next: T,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => !valuesEqual(original[key], value)),
  ) as Partial<T>;
}