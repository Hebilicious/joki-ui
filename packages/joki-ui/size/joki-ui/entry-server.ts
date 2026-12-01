import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import DocsPage from "./DocsPage.vue";

/** The page's HTML, rendered on the server as a site renders it, for main.ts to hydrate. */
export function render(): Promise<string> {
  return renderToString(createSSRApp(DocsPage));
}
