export function callEventHandler<E extends Event>(handler: unknown, event: E): void {
  if (typeof handler === "function") {
    (handler as (event: E) => void)(event);
    return;
  }
  if (Array.isArray(handler)) {
    for (const fn of handler) {
      if (typeof fn === "function") (fn as (event: E) => void)(event);
    }
  }
}

export function omitAttrs(
  attrs: Record<string, unknown>,
  names: readonly string[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (!names.includes(key)) result[key] = value;
  }
  return result;
}
