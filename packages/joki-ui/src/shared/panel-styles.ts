import css from "./panel.css?inline";

let adopted = false;

/**
 * Adds the panels' base styles (`panel.css`) to the document as a constructed stylesheet, once.
 *
 * Imported as a plain stylesheet, a bundler puts them in a `<link>` in the page's head, and that link blocks the page's
 * first paint, though every rule targets panels, which are closed when the page loads. Adopted while the page mounts,
 * they start a style recalculation and a layout inside the app's first script task, which Lighthouse then counts as
 * part of the first paint. So the first panel to open adopts them (`promoteToTopLayer`), just before it shows, and the
 * page's load changes no style. On the server, where there is no document, this does nothing.
 */
export function adoptPanelStyles(): void {
  if (adopted || typeof document === "undefined") return;
  adopted = true;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
