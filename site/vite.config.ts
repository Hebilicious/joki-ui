import { fileURLToPath } from "node:url";
import cssforge from "@hebilicious/cssforge-unplugin/vite";
import { cloudflare } from "@vaporpress/cloudflare";
import { defineConfig } from "vite";
import { inlineScript, siteFiles, vaporpress } from "vaporpress/vite";
import { buildComponentPages } from "./src/component-pages.ts";
import { highlight } from "./src/highlight.ts";
import { siteUrl } from "./src/nav.ts";
import { socialCard } from "./src/social-card.ts";

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const earlyScript = await inlineScript(path("src/early-init.ts"));

export default defineConfig({
  server: { fs: { allow: [repositoryRoot] } },
  plugins: [
    cssforge({ config: path("cssforge.config.ts") }),
    vaporpress({
      root: path("."),
      app: "src/app.ts",
      pages: "content",
      site: siteUrl,
      search: true,
      pageMarkdownFiles: { "/": "src/home.md" },
      extraPages: buildComponentPages,
      alwaysRenderSlots: ["JokiTabsList", "JokiTabsTab", "JokiTabsPanel"],
      headHtml: `<meta name="color-scheme" content="dark light"><meta name="theme-color" content="#0a0d10"><link rel="icon" href="/favicon.svg" type="image/svg+xml">${earlyScript}`,
      markdown: {
        highlight,
      },
      plugins: [
        siteFiles({
          strict: true,
          cards: true,
          fonts: [
            fileURLToPath(import.meta.resolve("@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2")),
            fileURLToPath(import.meta.resolve("@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff2")),
            fileURLToPath(import.meta.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2")),
          ],
          card: socialCard,
          llmsSections: {
            "/docs/": "Guides",
            "/components/": "Components",
          },
        }),
        cloudflare({
          worker: {
            name: "joki-ui",
            compatibilityDate: "2026-12-01",
            workersDev: true,
          },
        }),
      ],
    }),
  ],
});
