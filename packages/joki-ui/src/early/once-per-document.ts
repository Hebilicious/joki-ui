/**
 * Runs `install` unless it already ran in this document for `key`. The keys installed so far are a JSON list in
 * `attribute` on <html>, so a page that inlines two copies of the same script, or calls a function twice, still gets
 * one set of listeners. Returns a cleanup function that tears down the installed listeners and clears `key`.
 */
export function installOncePerDocument(
  attribute: string,
  key: string,
  install: () => (() => void) | void,
): () => void {
  const root = document.documentElement;
  const installed: unknown = JSON.parse(root.getAttribute(attribute) ?? "[]");
  const keys = Array.isArray(installed) ? installed : [];
  if (keys.includes(key)) return () => {};
  root.setAttribute(attribute, JSON.stringify([...keys, key]));
  const teardown = install();
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    teardown?.();
    const current: unknown = JSON.parse(root.getAttribute(attribute) ?? "[]");
    if (!Array.isArray(current)) return;
    const remaining = current.filter((entry) => entry !== key);
    if (remaining.length === 0) root.removeAttribute(attribute);
    else root.setAttribute(attribute, JSON.stringify(remaining));
  };
}
