/**
 * Checks the npm package as an app gets it: packs packages/joki-ui (after `joki-ui:build`), installs the tarball in a
 * new project outside the workspace with the versions of Vue, XState and the build tools from the workspace catalog,
 * then type-checks the app (`consumer/`) against the published types, builds it for the browser, and renders it on the
 * server from the published server build. It fails when any step fails or the rendered page lacks the components.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const packageDir = fileURLToPath(new URL("../", import.meta.url));
const workspace = fileURLToPath(new URL("../../../", import.meta.url));

/** A version from the workspace catalog (pnpm-workspace.yaml), which every package's `catalog:` points at. */
function catalogVersion(name: string): string {
  const yaml = readFileSync(join(workspace, "pnpm-workspace.yaml"), "utf8");
  const quoted = name.replace(/[/.]/g, (char) => `\\${char}`);
  const match = new RegExp(`^  "?${quoted}"?: "?([^"\\n]+)"?$`, "m").exec(yaml);
  if (!match?.[1]) throw new Error(`${name} is not in the workspace catalog`);
  return match[1];
}

function run(command: string, args: readonly string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

const project = mkdtempSync(join(tmpdir(), "joki-ui-consumer-"));
try {
  run("pnpm", ["pack", "--pack-destination", project], packageDir);
  const tarball = readdirSync(project).find((file) => file.endsWith(".tgz"));
  if (!tarball) throw new Error("pnpm pack wrote no tarball");

  cpSync(join(packageDir, "consumer"), project, { recursive: true });
  const dependencies = Object.fromEntries(
    ["vue", "xstate", "@xstate/vue"].map((name) => [name, catalogVersion(name)]),
  );
  const devDependencies = Object.fromEntries(
    ["vite-plus", "@vizejs/vite-plugin", "vize", "tsrs"].map((name) => [name, catalogVersion(name)]),
  );
  writeFileSync(
    join(project, "package.json"),
    JSON.stringify(
      {
        name: "joki-ui-consumer",
        private: true,
        type: "module",
        dependencies: { "joki-ui": `file:./${tarball}`, ...dependencies },
        devDependencies,
      },
      null,
      2,
    ),
  );
  run("pnpm", ["install", "--ignore-workspace"], project);

  run(join(project, "node_modules/.bin/vize"), ["check", "--tsrs-path", "node_modules/.bin/tsrs", "--tsconfig", "tsconfig.json", "."], project);

  const build = join(project, "build.ts");
  writeFileSync(
    build,
    `import vize from "@vizejs/vite-plugin";
import { build } from "vite-plus";
const plugins = () => [...vize({ configMode: false, scanPatterns: [], vapor: true })];
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { outDir: "dist/client" } });
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { ssr: "entry-server.ts", outDir: "dist/server" } });
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { outDir: "dist/popover-only", rolldownOptions: { input: "popover-only.html" } } });
`,
  );
  run("node", [build], project);

  const server: unknown = await import(pathToFileURL(join(project, "dist/server/entry-server.js")).href);
  if (typeof server !== "object" || server === null || !("render" in server) || typeof server.render !== "function") {
    throw new Error("The consumer's server build has no render function");
  }
  const html: unknown = await server.render();
  if (typeof html !== "string") throw new Error("The consumer's server render returned no string");
  for (const expected of ['aria-haspopup="dialog"', 'aria-haspopup="listbox"', "On this page"]) {
    if (!html.includes(expected)) throw new Error(`The rendered page lacks ${expected}:\n${html}`);
  }
  // Tree shaking: an app that imports only JokiPopover ships none of the other families' code.
  const popoverOnly = readBundle(join(project, "dist/popover-only/assets"));
  const fullPage = readBundle(join(project, "dist/client/assets"));
  const foreignCode = [
    ...["JokiCollapsible", "JokiCommand", "JokiDialog", "JokiMenu", "JokiSelect", "JokiTabs"],
    ...["showModal", "listbox", "menuitem", "tablist", "aria-activedescendant"],
  ];
  for (const foreign of foreignCode) {
    if (popoverOnly.includes(foreign)) {
      throw new Error(`An app that imports only JokiPopover still ships "${foreign}": the package does not tree-shake.`);
    }
  }
  console.log(
    `The published package installs, type-checks, builds and renders on the server (${tarball}). An app with only ` +
      `JokiPopover ships ${popoverOnly.length} B of JavaScript, against ${fullPage.length} B with the popover and ` +
      "the select, and none of the other families' code.",
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}

/** Every JavaScript file of a built app's assets, together. */
function readBundle(assets: string): string {
  return readdirSync(assets)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(join(assets, file), "utf8"))
    .join("\n");
}
