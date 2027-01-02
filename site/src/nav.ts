import packageJson from "../../packages/joki-ui/package.json" with { type: "json" };
import type { NavItem } from "./catalog/types.ts";

export const repository = "https://github.com/Hebilicious/joki-ui";
export const npmPackage = "https://www.npmjs.com/package/joki-ui";
export const siteUrl = "https://joki-ui.hebilicious.workers.dev";
export const packageVersion: string = packageJson.version;

export const guides: readonly NavItem[] = [
  { path: "/docs/", title: "Quick Start", group: "Guides" },
  { path: "/docs/styling/", title: "Styling & Top Layer", group: "Guides" },
  { path: "/docs/placement/", title: "Placement", group: "Guides" },
  { path: "/docs/early/", title: "Before Hydration (early)", group: "Guides" },
  { path: "/docs/nuxt/", title: "Nuxt Module", group: "Guides" },
  { path: "/docs/effect/", title: "Effect v4", group: "Guides" },
  { path: "/docs/agents/", title: "For AI Agents", group: "Guides" },
];
