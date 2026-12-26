import css from "./token-input.css?inline";

const adoptedRoots = new WeakSet<Document | ShadowRoot>();

export function adoptTokenInputStyles(el: HTMLElement): void {
  if (typeof CSSStyleSheet === "undefined") return;
  const root = el.getRootNode();
  const target: Document | ShadowRoot = root instanceof ShadowRoot ? root : el.ownerDocument;
  if (adoptedRoots.has(target) || !("adoptedStyleSheets" in target)) return;
  adoptedRoots.add(target);
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
}
