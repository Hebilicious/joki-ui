/**
 * Checks the npm package as an app gets it: packs packages/joki-ui (after `joki-ui:build`), installs the tarball in a
 * new project outside the workspace with the versions of Vue, XState and the build tools from the workspace catalog,
 * then type-checks the app (`consumer/`) against the published types, builds it for the browser, and renders it on the
 * server from the published server build, and bundles `joki-ui/early` into one inline script (`consumer/early.ts`). It
 * fails when any step fails, the rendered page lacks the components, an app with only JokiPopover ships another
 * family's code, or the inline script holds a module of Vue or XState.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { verifyApiSnapshot, verifyDtsHygiene } from "./api-snapshot.ts";

const packageDir = fileURLToPath(new URL("../", import.meta.url));
const workspace = fileURLToPath(new URL("../../../", import.meta.url));

/** A version from the workspace catalog (pnpm-workspace.yaml), which every package's `catalog:` points at. */
function catalogVersion(name: string, catalogName?: string): string {
  const yaml = readFileSync(join(workspace, "pnpm-workspace.yaml"), "utf8");
  const quoted = name.replace(/[/.]/g, (char) => `\\${char}`);
  if (catalogName !== undefined) {
    const sectionMatch = new RegExp(`^  ${catalogName}:\\n((?:    [^\\n]+\\n?)+)`, "m").exec(yaml);
    const entryMatch = sectionMatch?.[1]
      ? new RegExp(`^    "?${quoted}"?: "?([^"\\n]+)"?$`, "m").exec(sectionMatch[1])
      : null;
    if (!entryMatch?.[1]) throw new Error(`${name} is not in workspace catalog "${catalogName}"`);
    return entryMatch[1];
  }
  const match = new RegExp(`^  "?${quoted}"?: "?([^"\\n]+)"?$`, "m").exec(yaml);
  if (!match?.[1]) throw new Error(`${name} is not in the workspace catalog`);
  return match[1];
}

function writeConsumerWorkspace(dir: string): void {
  const vueTscVersion = catalogVersion("vue-tsc");
  writeFileSync(
    join(dir, "pnpm-workspace.yaml"),
    [
      "minimumReleaseAgeExclude:",
      `  - vue-tsc@${vueTscVersion}`,
      `  - "@vue/language-core@${vueTscVersion}"`,
      '  - "@volar/typescript@2.5.0-alpha.4"',
      '  - "@volar/language-core@2.5.0-alpha.4"',
      '  - "@volar/language-service@2.5.0-alpha.4"',
      '  - "@volar/source-map@2.5.0-alpha.4"',
      "",
    ].join("\n"),
  );
}

function run(command: string, args: readonly string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

interface ParsedSemver {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (number | string)[];
}

function parseSemver(version: string): ParsedSemver {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version.trim());
  if (!match) throw new Error(`Invalid semver version: "${version}"`);
  const prerelease = match[4]
    ? match[4].split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part))
    : [];
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
  };
}

function compareSemver(a: ParsedSemver, b: ParsedSemver): number {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  if (a.patch !== b.patch) return a.patch - b.patch;
  if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0;
  if (a.prerelease.length === 0) return 1;
  if (b.prerelease.length === 0) return -1;
  const limit = Math.max(a.prerelease.length, b.prerelease.length);
  for (let index = 0; index < limit; index += 1) {
    const left = a.prerelease[index];
    const right = b.prerelease[index];
    if (left === undefined) return -1;
    if (right === undefined) return 1;
    if (left === right) continue;
    if (typeof left === "number" && typeof right === "number") return left - right;
    if (typeof left === "number") return -1;
    if (typeof right === "number") return 1;
    return left < right ? -1 : 1;
  }
  return 0;
}

function parsePartialSemver(raw: string): {
  readonly major: number;
  readonly minor: number | null;
  readonly patch: number | null;
  readonly prerelease: readonly (number | string)[];
} {
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?$/.exec(raw.trim());
  if (!match) throw new Error(`Invalid semver range token: "${raw}"`);
  const prerelease = match[4]
    ? match[4].split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part))
    : [];
  return {
    major: Number(match[1]),
    minor: match[2] === undefined ? null : Number(match[2]),
    patch: match[3] === undefined ? null : Number(match[3]),
    prerelease,
  };
}

function fullVersion(partial: ReturnType<typeof parsePartialSemver>): ParsedSemver {
  return {
    major: partial.major,
    minor: partial.minor ?? 0,
    patch: partial.patch ?? 0,
    prerelease: partial.prerelease,
  };
}

function satisfiesComparator(version: ParsedSemver, comparator: string): { readonly ok: boolean; readonly prereleaseBase: ParsedSemver | null } {
  const token = comparator.trim();
  if (token === "" || token === "*") return { ok: true, prereleaseBase: null };

  const opMatch = /^(\^|~|>=|<=|>|<|=)?\s*(.+)$/.exec(token);
  if (!opMatch?.[2]) throw new Error(`Invalid semver comparator: "${comparator}"`);
  const op = opMatch[1] ?? "=";
  const partial = parsePartialSemver(opMatch[2]);
  const base = fullVersion(partial);
  const prereleaseBase = base.prerelease.length > 0 ? base : null;

  if (op === "^") {
    if (compareSemver(version, base) < 0) return { ok: false, prereleaseBase };
    const upper: ParsedSemver =
      base.major > 0
        ? { major: base.major + 1, minor: 0, patch: 0, prerelease: [] }
        : base.minor > 0
          ? { major: 0, minor: base.minor + 1, patch: 0, prerelease: [] }
          : { major: 0, minor: 0, patch: base.patch + 1, prerelease: [] };
    return { ok: compareSemver(version, upper) < 0, prereleaseBase };
  }
  if (op === "~") {
    if (compareSemver(version, base) < 0) return { ok: false, prereleaseBase };
    const upper: ParsedSemver =
      partial.minor === null
        ? { major: base.major + 1, minor: 0, patch: 0, prerelease: [] }
        : { major: base.major, minor: base.minor + 1, patch: 0, prerelease: [] };
    return { ok: compareSemver(version, upper) < 0, prereleaseBase };
  }
  if (op === ">=") return { ok: compareSemver(version, base) >= 0, prereleaseBase };
  if (op === "<=") return { ok: compareSemver(version, base) <= 0, prereleaseBase };
  if (op === ">") return { ok: compareSemver(version, base) > 0, prereleaseBase };
  if (op === "<") return { ok: compareSemver(version, base) < 0, prereleaseBase };
  if (partial.minor === null) {
    return { ok: version.major === base.major, prereleaseBase };
  }
  if (partial.patch === null) {
    return { ok: version.major === base.major && version.minor === base.minor, prereleaseBase };
  }
  return { ok: compareSemver(version, base) === 0, prereleaseBase };
}

function satisfiesComparatorSet(version: ParsedSemver, setExpr: string): boolean {
  const comparators = setExpr.trim().split(/\s+/).filter(Boolean);
  if (comparators.length === 0) return true;
  let allowsPrerelease = version.prerelease.length === 0;
  for (const comparator of comparators) {
    const result = satisfiesComparator(version, comparator);
    if (!result.ok) return false;
    if (
      !allowsPrerelease &&
      result.prereleaseBase !== null &&
      result.prereleaseBase.major === version.major &&
      result.prereleaseBase.minor === version.minor &&
      result.prereleaseBase.patch === version.patch
    ) {
      allowsPrerelease = true;
    }
  }
  return allowsPrerelease;
}

function satisfiesPeerRange(version: string, rangeExpr: string): boolean {
  const parsed = parseSemver(version);
  return rangeExpr.split("||").some((branch) => satisfiesComparatorSet(parsed, branch));
}

function splitPackageSpec(spec: string): { readonly name: string; readonly version: string } | null {
  const atIndex = spec.lastIndexOf("@");
  if (atIndex <= 0) return null;
  return { name: spec.slice(0, atIndex), version: spec.slice(atIndex + 1) };
}

function readDocumentedInstallCommand(
  filePath: string,
  prefix: "pnpm add " | "npm install " | "yarn add " | "bun add ",
): string[] {
  const source = readFileSync(filePath, "utf8");
  const line = source
    .split("\n")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix) && /\bjoki-ui\b/.test(entry) && /\bvue@/.test(entry));
  if (!line) throw new Error(`${filePath} is missing a versioned \`${prefix}...\` install command`);
  return line.split(/\s+/);
}

function readInstallTabsSpec(filePath: string): { readonly packages: string; readonly npmFlags: string } {
  const source = readFileSync(filePath, "utf8");
  const tagMatch = /<InstallTabs\b[^>]*>/.exec(source);
  if (!tagMatch) throw new Error(`${filePath} is missing <InstallTabs ... />`);
  const packagesMatch = /\bpackages="([^"]+)"/.exec(tagMatch[0]);
  const flagsMatch = /\bnpm-flags="([^"]+)"/.exec(tagMatch[0]);
  if (!packagesMatch?.[1]) throw new Error(`${filePath} <InstallTabs> is missing packages attribute`);
  return { packages: packagesMatch[1].trim(), npmFlags: flagsMatch?.[1]?.trim() ?? "" };
}

function verifyDocumentedInstall(tarballPath: string): void {
  const docPaths = [
    join(workspace, "README.md"),
    join(packageDir, "README.md"),
    join(workspace, "site/src/home.md"),
  ];
  const installTabsPaths = [
    join(workspace, "site/content/docs/index.md"),
    join(workspace, "site/content/index.vue"),
  ];
  const pkgJson = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as {
    readonly peerDependencies?: Record<string, string>;
    readonly peerDependenciesMeta?: Record<string, { readonly optional?: boolean }>;
  };
  const peerDependencies = pkgJson.peerDependencies ?? {};
  const peerDependenciesMeta = pkgJson.peerDependenciesMeta ?? {};
  const requiredPeerNames = Object.keys(peerDependencies).filter(
    (name) => !peerDependenciesMeta[name]?.optional,
  );

  const canonicalPnpm = readDocumentedInstallCommand(docPaths[0]!, "pnpm add ");
  const canonicalPackages = canonicalPnpm.slice(2);
  const canonicalNpm = readDocumentedInstallCommand(docPaths[0]!, "npm install ");
  const canonicalNpmFlags = canonicalNpm.slice(2, canonicalNpm.length - canonicalPackages.length).join(" ");

  for (const prefix of ["pnpm add ", "npm install ", "yarn add ", "bun add "] as const) {
    const [canonical, ...others] = docPaths.map((filePath) => readDocumentedInstallCommand(filePath, prefix));
    for (const [index, other] of others.entries()) {
      if (other.join(" ") !== canonical!.join(" ")) {
        throw new Error(`${docPaths[index + 1]} \`${prefix.trim()}\` command differs from ${docPaths[0]}`);
      }
    }
    const trailingPackages = canonical!.slice(canonical!.length - canonicalPackages.length);
    if (trailingPackages.join(" ") !== canonicalPackages.join(" ")) {
      throw new Error(`\`${prefix.trim()}\` packages in ${docPaths[0]} differ from \`pnpm add\``);
    }
  }

  for (const sitePath of installTabsPaths) {
    const tabs = readInstallTabsSpec(sitePath);
    if (tabs.packages !== canonicalPackages.join(" ")) {
      throw new Error(
        `${sitePath} <InstallTabs packages="${tabs.packages}"> differs from ${docPaths[0]} ("${canonicalPackages.join(" ")}")`,
      );
    }
    if (tabs.npmFlags !== canonicalNpmFlags) {
      throw new Error(
        `${sitePath} <InstallTabs npm-flags="${tabs.npmFlags}"> differs from ${docPaths[0]} ("${canonicalNpmFlags}")`,
      );
    }
  }

  const pinnedPeers = new Map<string, string>();
  for (const spec of canonicalPackages) {
    const parsed = splitPackageSpec(spec);
    if (!parsed) continue;
    pinnedPeers.set(parsed.name, parsed.version);
  }
  for (const peerName of requiredPeerNames) {
    const pinnedVersion = pinnedPeers.get(peerName);
    const range = peerDependencies[peerName]!;
    if (!pinnedVersion) {
      throw new Error(
        `Documented install command is missing pinned version for required peer "${peerName}" (${range})`,
      );
    }
    if (!satisfiesPeerRange(pinnedVersion, range)) {
      throw new Error(
        `Documented install pins ${peerName}@${pinnedVersion}, which does not satisfy package.json peerDependencies "${peerName}": "${range}"`,
      );
    }
  }

  const manifest = JSON.stringify({ name: "joki-ui-doc-install", private: true, type: "module" }, null, 2);

  for (const [bin, command, extraFlag] of [
    ["pnpm", canonicalPnpm, "--ignore-workspace"],
    ["npm", canonicalNpm, "--dry-run"],
  ] as const) {
    const dir = mkdtempSync(join(tmpdir(), `joki-ui-doc-${bin}-`));
    try {
      writeFileSync(join(dir, "package.json"), manifest);
      const args = [
        ...command.slice(1).map((arg) => (arg === "joki-ui" ? `file:${tarballPath}` : arg)),
        extraFlag,
      ];
      run(bin, args, dir);

      if (bin === "pnpm") {
        for (const [peerName, expectedVersion] of pinnedPeers) {
          const installedPkg = JSON.parse(
            readFileSync(join(dir, "node_modules", peerName, "package.json"), "utf8"),
          ) as { readonly version: string };
          if (installedPkg.version !== expectedVersion) {
            throw new Error(
              `Documented pnpm install resolved ${peerName}@${installedPkg.version}, expected ${expectedVersion}`,
            );
          }
        }

        for (const file of ["App.vue", "main.ts", "index.html"]) {
          cpSync(join(packageDir, "consumer", file), join(dir, file));
        }
        run(
          "pnpm",
          [
            "add",
            "-D",
            `vite-plus@${catalogVersion("vite-plus")}`,
            `@vitejs/plugin-vue@${catalogVersion("@vitejs/plugin-vue")}`,
            "--ignore-workspace",
          ],
          dir,
        );
        const installedVue = JSON.parse(
          readFileSync(join(dir, "node_modules/vue/package.json"), "utf8"),
        ) as { readonly version: string };
        if (installedVue.version !== pinnedPeers.get("vue")) {
          throw new Error(
            `Vite devDependency install drifted documented vue from ${pinnedPeers.get("vue")} to ${installedVue.version}`,
          );
        }
        const docBuild = join(dir, "build-doc.ts");
        writeFileSync(
          docBuild,
          `import vue from "@vitejs/plugin-vue";
import { build } from "vite-plus";
await build({
  configFile: false,
  root: ".",
  mode: "production",
  logLevel: "warn",
  plugins: [vue({ features: { vapor: true } })],
  build: { outDir: "dist/client" },
});
`,
        );
        run("node", [docBuild], dir);
        const builtJs = readBundle(join(dir, "dist/client/assets"));
        if (builtJs.length === 0) {
          throw new Error("Documented-install Vite client build produced no JavaScript bundle");
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

const project = mkdtempSync(join(tmpdir(), "joki-ui-consumer-"));
const effectProject = mkdtempSync(join(tmpdir(), "joki-ui-effect-consumer-"));
const nuxtTypesProject = mkdtempSync(join(tmpdir(), "joki-ui-nuxt-types-consumer-"));
try {
  run("pnpm", ["pack", "--pack-destination", project], packageDir);
  const tarball = readdirSync(project).find((file) => file.endsWith(".tgz"));
  if (!tarball) throw new Error("pnpm pack wrote no tarball");
  verifyDocumentedInstall(join(project, tarball));

  const nuxtConsumerDir = join(packageDir, "consumer/nuxt");
  const effectConsumerDir = join(packageDir, "consumer/effect");
  cpSync(join(packageDir, "consumer"), project, {
    recursive: true,
    filter: (source) => source !== nuxtConsumerDir && source !== effectConsumerDir,
  });
  const dependencies = Object.fromEntries(
    ["vue", "xstate", "@xstate/vue"].map((name) => [name, catalogVersion(name)]),
  );
  const devDependencies = {
    ...Object.fromEntries(
      ["vite-plus", "@vitejs/plugin-vue", "vize", "tsrs", "unplugin-vue-components", "vue-tsc", "@types/node"].map(
        (name) => [name, catalogVersion(name)],
      ),
    ),
    typescript: catalogVersion("typescript", "vueTsc"),
  };
  writeConsumerWorkspace(project);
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
  run("pnpm", ["install"], project);

  const packedTypesDir = join(project, "node_modules/joki-ui/dist/types");
  const packedPkgJson = join(project, "node_modules/joki-ui/package.json");
  verifyDtsHygiene(packedTypesDir, packedPkgJson);
  verifyApiSnapshot(packedTypesDir, packedPkgJson, join(packageDir, "build/public-api.snapshot.txt"));

  for (const dir of ["dist/client", "dist/server"]) {
    const baseDir = join(project, "node_modules/joki-ui", dir);
    for (const file of walkJsFiles(baseDir, join(baseDir, "effect"))) {
      const source = readFileSync(file, "utf8");
      if (/(?:from|import)\s*["'](?:effect(?:\/|["'])|@effect\/atom-vue["'])/.test(source)) {
        throw new Error(`Core joki-ui module ${file} must not import effect or @effect/atom-vue.`);
      }
    }
  }

  run(
    "node",
    [
      "--input-type=module",
      "-e",
      'import pkg from "joki-ui/package.json" with { type: "json" }; import { parseColor, formatColor } from "joki-ui/color"; import { fromText, toText } from "joki-ui/token"; if (pkg.name !== "joki-ui") throw new Error("joki-ui/package.json failed"); const parsed = parseColor("#3b82f6"); if (!parsed || formatColor(parsed, "hex") !== "#3b82f6") throw new Error("joki-ui/color failed"); if (toText(fromText("hi [@Ada](user:ada)")) !== "hi [@Ada](user:ada)") throw new Error("joki-ui/token failed");',
    ],
    project,
  );

  const hoverIntentDts = readFileSync(join(project, "node_modules/joki-ui/dist/types/shared/hover-intent.d.ts"), "utf8");
  const warmGroupMatch = /export interface HoverWarmGroup\s*\{([\s\S]*?)\}/.exec(hoverIntentDts);
  if (!warmGroupMatch) {
    throw new Error("HoverWarmGroup interface missing from emitted hover-intent.d.ts");
  }
  for (const forbidden of ["isWarm", "resolveDelay", "activate", "deactivate", "remove", "reset"]) {
    if (warmGroupMatch[1]!.includes(forbidden)) {
      throw new Error(`HoverWarmGroup in hover-intent.d.ts leaks internal method "${forbidden}"`);
    }
  }

  run(join(project, "node_modules/.bin/vize"), ["check", "--tsrs-path", "node_modules/.bin/tsrs", "--tsconfig", "tsconfig.json", "."], project);
  run(join(project, "node_modules/.bin/vue-tsc"), ["--noEmit", "-p", "tsconfig.json"], project);

  writeFileSync(
    join(project, "nodenext-check.ts"),
    [
      'import pkg from "joki-ui/package.json" with { type: "json" };',
      'import {',
      '  JokiPopover,',
      '  JokiSelect,',
      '  createFileInputController,',
      '  createListboxController,',
      '  createPaginationController,',
      '  createPasswordInputController,',
      '  createScrollAreaController,',
      '  createStepperController,',
      '  type PlacementOptions,',
      '} from "joki-ui";',
      'import { parseColor, formatColor } from "joki-ui/color";',
      'import { selectTabsOnInput } from "joki-ui/early";',
      'import { JokiResolver, JOKI_COMPONENTS } from "joki-ui/resolver";',
      'import { fromText, toText } from "joki-ui/token";',
      'const placement: PlacementOptions = { side: undefined, offset: 4 };',
      'const controllers = [',
      '  createStepperController(),',
      '  createPaginationController(),',
      '  createScrollAreaController(),',
      '  createPasswordInputController(),',
      '  createFileInputController(),',
      '  createListboxController(),',
      '];',
      'void [pkg.name, JokiPopover, JokiSelect, placement, controllers, parseColor, formatColor, selectTabsOnInput, JokiResolver({ prefix: "Ui" }), JOKI_COMPONENTS, fromText, toText];',
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(project, "tsconfig.nodenext.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2023", "DOM", "DOM.Iterable"],
          module: "NodeNext",
          moduleResolution: "NodeNext",
          resolveJsonModule: true,
          noEmit: true,
          strict: true,
          verbatimModuleSyntax: true,
          skipLibCheck: false,
        },
        include: ["nodenext-check.ts", "App.vue", "PopoverOnly.vue"],
      },
      null,
      2,
    ),
  );
  run(join(project, "node_modules/.bin/vue-tsc"), ["--noEmit", "-p", "tsconfig.nodenext.json"], project);
  // Vue 3.6-rc.21's own @vue/reactivity and @vue/runtime-vapor .d.ts files fail exactOptionalPropertyTypes without skipLibCheck.
  run(
    join(project, "node_modules/.bin/vue-tsc"),
    ["--noEmit", "-p", "tsconfig.nodenext.json", "--exactOptionalPropertyTypes", "--skipLibCheck"],
    project,
  );

  writeFileSync(
    join(project, "ResolverApp.vue"),
    `<template>
  <UiPopover>
    <UiPopoverTrigger>Auto-imported</UiPopoverTrigger>
    <UiPopoverContent aria-label="Auto-imported">Resolved via JokiResolver</UiPopoverContent>
  </UiPopover>
</template>
`,
  );
  writeFileSync(
    join(project, "entry-resolver.ts"),
    `import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import ResolverApp from "./ResolverApp.vue";

export function render(): Promise<string> {
  return renderToString(createSSRApp(ResolverApp));
}
`,
  );

  const build = join(project, "build.ts");
  writeFileSync(
    build,
    `import { writeFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import Components from "unplugin-vue-components/vite";
import { JokiResolver } from "joki-ui/resolver";
import { build } from "vite-plus";
const plugins = () => [vue({ features: { vapor: true } })];
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { outDir: "dist/client" } });
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { ssr: "entry-server.ts", outDir: "dist/server" } });
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: [...plugins(), Components({ dts: false, resolvers: [JokiResolver({ prefix: "Ui" })] })], build: { ssr: "entry-resolver.ts", outDir: "dist/resolver-server" } });
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { outDir: "dist/popover-only", rolldownOptions: { input: "popover-only.html" } } });
const early = await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", build: { write: false, rolldownOptions: { input: "early.ts", output: { format: "iife" } } } });
const [script] = (Array.isArray(early) ? early[0] : early).output;
writeFileSync("dist/early.json", JSON.stringify({ code: script.code, modules: script.moduleIds }));
`,
  );
  run("node", [build], project);

  const resolverServer: unknown = await import(pathToFileURL(join(project, "dist/resolver-server/entry-resolver.js")).href);
  if (
    typeof resolverServer !== "object" ||
    resolverServer === null ||
    !("render" in resolverServer) ||
    typeof resolverServer.render !== "function"
  ) {
    throw new Error("The resolver consumer's server build has no render function");
  }
  const resolverHtml: unknown = await resolverServer.render();
  if (typeof resolverHtml !== "string" || !resolverHtml.includes('aria-haspopup="dialog"') || !resolverHtml.includes("Auto-imported")) {
    throw new Error(`JokiResolver + unplugin-vue-components failed to auto-import UiPopover:\n${String(resolverHtml)}`);
  }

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
  const indexSource = readFileSync(join(packageDir, "src/index.ts"), "utf8");
  const otherJokiComponents = [...indexSource.matchAll(/export\s*\{\s*default\s+as\s+(Joki[A-Za-z0-9]+)\s*\}/g)]
    .map((match) => match[1])
    .filter((name): name is string => typeof name === "string" && !name.startsWith("JokiPopover"));
  if (otherJokiComponents.length === 0) {
    throw new Error("Found no non-Popover Joki* exports in src/index.ts to verify tree-shaking against.");
  }
  const foreignCode = [
    ...otherJokiComponents,
    "JokiEffectError",
    "showModal",
    "listbox",
    "menuitem",
    "tablist",
    "aria-activedescendant",
  ];
  for (const foreign of foreignCode) {
    if (popoverOnly.includes(foreign)) {
      throw new Error(`An app that imports only JokiPopover still ships "${foreign}": the package does not tree-shake.`);
    }
  }
  // joki-ui/early, bundled into one inline script as an app's head carries it: no module of Vue or XState is in it.
  const early: unknown = JSON.parse(readFileSync(join(project, "dist/early.json"), "utf8"));
  if (!isBundledScript(early)) throw new Error("The consumer's build wrote no inline script for joki-ui/early");
  const fromJokiUi = early.modules.filter((id) => /[\\/]node_modules[\\/]joki-ui[\\/]dist[\\/]client[\\/]early[\\/]/.test(id));
  if (fromJokiUi.length === 0) throw new Error(`The inline script holds no module of joki-ui/early:\n${early.modules.join("\n")}`);
  const vueOrXState = early.modules.filter((id) =>
    /[\\/]node_modules[\\/](vue|@vue|xstate|@xstate|effect|@effect)[\\/]/.test(id),
  );
  if (vueOrXState.length > 0) throw new Error(`The joki-ui/early inline script bundles runtime deps:\n${vueOrXState.join("\n")}`);

  cpSync(effectConsumerDir, effectProject, { recursive: true });
  const effectDeps = Object.fromEntries(
    ["vue", "xstate", "@xstate/vue", "effect"].map((name) => [name, catalogVersion(name)]),
  );
  writeConsumerWorkspace(effectProject);
  writeFileSync(
    join(effectProject, "package.json"),
    JSON.stringify(
      {
        name: "joki-ui-effect-consumer",
        private: true,
        type: "module",
        dependencies: { "joki-ui": `file:${join(project, tarball)}`, ...effectDeps },
        devDependencies,
      },
      null,
      2,
    ),
  );
  run("pnpm", ["install"], effectProject);
  run(
    join(effectProject, "node_modules/.bin/vize"),
    ["check", "--tsrs-path", "node_modules/.bin/tsrs", "--tsconfig", "tsconfig.json", "."],
    effectProject,
  );
  run(join(effectProject, "node_modules/.bin/vue-tsc"), ["--noEmit", "-p", "tsconfig.json"], effectProject);
  writeFileSync(
    join(effectProject, "nodenext-effect-check.ts"),
    [
      'import * as Effect from "effect/Effect";',
      'import * as Layer from "effect/Layer";',
      'import * as Atom from "effect/reactivity/Atom";',
      'import * as AsyncResult from "effect/reactivity/AsyncResult";',
      'import * as AtomRegistry from "effect/reactivity/AtomRegistry";',
      'import {',
      '  effectAction,',
      '  effectLoader,',
      '  effectTriggerLoader,',
      '  extractEffectError,',
      '  provideJokiLayer,',
      '  useAtomOptions,',
      '  useEffectAction,',
      '  useEffectOptions,',
      '  useEffectToast,',
      '  useEffectTriggerLoader,',
      '  useJokiRuntime,',
      '} from "joki-ui/effect";',
      'const action = effectAction((_value: string) => Effect.void);',
      'const loader = effectLoader((query: string) => Effect.succeed([{ value: query, label: query }]));',
      'const triggerLoader = effectTriggerLoader((query: string) => Effect.succeed([{ value: query, label: query }]));',
      'const registry = AtomRegistry.make();',
      'const atom = Atom.make(AsyncResult.success<readonly { value: string; label: string }[], string>([]));',
      'void [',
      '  action,',
      '  loader,',
      '  triggerLoader,',
      '  extractEffectError,',
      '  provideJokiLayer,',
      '  Layer.empty,',
      '  useAtomOptions,',
      '  atom,',
      '  registry,',
      '  useEffectAction,',
      '  useEffectOptions,',
      '  useEffectToast,',
      '  useEffectTriggerLoader,',
      '  useJokiRuntime,',
      '];',
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(effectProject, "tsconfig.nodenext.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2023", "DOM", "DOM.Iterable"],
          module: "NodeNext",
          moduleResolution: "NodeNext",
          noEmit: true,
          strict: true,
          verbatimModuleSyntax: true,
          skipLibCheck: false,
        },
        include: ["nodenext-effect-check.ts", "App.vue"],
      },
      null,
      2,
    ),
  );
  run(join(effectProject, "node_modules/.bin/vue-tsc"), ["--noEmit", "-p", "tsconfig.nodenext.json"], effectProject);
  run(
    join(effectProject, "node_modules/.bin/vue-tsc"),
    ["--noEmit", "-p", "tsconfig.nodenext.json", "--exactOptionalPropertyTypes", "--skipLibCheck"],
    effectProject,
  );
  run(
    "node",
    [
      "--input-type=module",
      "-e",
      'import * as Effect from "effect/Effect"; import { effectAction, useJokiRuntime } from "joki-ui/effect"; const run = effectAction(() => Effect.void); await run("save", { signal: new AbortController().signal }); if (await useJokiRuntime().runPromise(Effect.succeed("ok")) !== "ok") throw new Error("Unexpected result");',
    ],
    effectProject,
  );
  const effectBuild = join(effectProject, "build.ts");
  writeFileSync(
    effectBuild,
    `import vue from "@vitejs/plugin-vue";
import { build } from "vite-plus";
const plugins = () => [vue({ features: { vapor: true } })];
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { outDir: "dist/client" } });
await build({ configFile: false, root: ".", mode: "production", logLevel: "warn", plugins: plugins(), build: { ssr: "entry-server.ts", outDir: "dist/server" } });
`,
  );
  run("node", [effectBuild], effectProject);

  const effectServer: unknown = await import(pathToFileURL(join(effectProject, "dist/server/entry-server.js")).href);
  if (
    typeof effectServer !== "object" ||
    effectServer === null ||
    !("render" in effectServer) ||
    typeof effectServer.render !== "function"
  ) {
    throw new Error("The joki-ui/effect consumer's server build has no render function");
  }
  const effectHtml: unknown = await effectServer.render();
  if (typeof effectHtml !== "string") throw new Error("The joki-ui/effect consumer's server render returned no string");
  for (const expected of ["Effect Menu", 'role="combobox"']) {
    if (!effectHtml.includes(expected)) {
      throw new Error(`The joki-ui/effect rendered page lacks ${expected}:\n${effectHtml}`);
    }
  }

  writeConsumerWorkspace(nuxtTypesProject);
  writeFileSync(
    join(nuxtTypesProject, "package.json"),
    JSON.stringify(
      {
        name: "joki-ui-nuxt-types-consumer",
        private: true,
        type: "module",
        dependencies: {
          "joki-ui": `file:${join(project, tarball)}`,
          "@nuxt/schema": catalogVersion("@nuxt/schema"),
          ...dependencies,
        },
        devDependencies: {
          "vue-tsc": catalogVersion("vue-tsc"),
          "@types/node": catalogVersion("@types/node"),
          typescript: catalogVersion("typescript", "vueTsc"),
        },
      },
      null,
      2,
    ),
  );
  writeFileSync(
    join(nuxtTypesProject, "nodenext-nuxt-check.ts"),
    [
      'import jokiUiModule, { type ModuleOptions } from "joki-ui/nuxt";',
      'const options: ModuleOptions = { prefix: "Ui" };',
      'void [jokiUiModule, options];',
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(nuxtTypesProject, "tsconfig.nodenext.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2023", "DOM", "DOM.Iterable"],
          module: "NodeNext",
          moduleResolution: "NodeNext",
          noEmit: true,
          strict: true,
          verbatimModuleSyntax: true,
          skipLibCheck: true,
        },
        include: ["nodenext-nuxt-check.ts"],
      },
      null,
      2,
    ),
  );
  run("pnpm", ["install"], nuxtTypesProject);
  run(join(nuxtTypesProject, "node_modules/.bin/vue-tsc"), ["--noEmit", "-p", "tsconfig.nodenext.json"], nuxtTypesProject);
  run(
    join(nuxtTypesProject, "node_modules/.bin/vue-tsc"),
    ["--noEmit", "-p", "tsconfig.nodenext.json", "--exactOptionalPropertyTypes"],
    nuxtTypesProject,
  );

  console.log(
    `The published package installs, type-checks, builds and renders on the server (${tarball}). An app with only ` +
      `JokiPopover ships ${popoverOnly.length} B of JavaScript, against ${fullPage.length} B with the popover and ` +
      "the select, and none of the other families' code. Its joki-ui/early inline script, minified, is " +
      `${Buffer.byteLength(early.code)} B (${gzipSync(early.code, { level: 9 }).length} B gzip), from ` +
      `${early.modules.length} modules, none of them Vue's or XState's. joki-ui/effect type-checks, runs natively ` +
      "in Node ESM, builds for client and server, and renders SSR with Effect alone (no @effect/atom-vue).",
  );
} finally {
  rmSync(project, { recursive: true, force: true });
  rmSync(effectProject, { recursive: true, force: true });
  rmSync(nuxtTypesProject, { recursive: true, force: true });
}

function walkJsFiles(dir: string, skipDir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (full === skipDir) continue;
    if (entry.isDirectory()) results.push(...walkJsFiles(full, skipDir));
    else if (entry.name.endsWith(".js")) results.push(full);
  }
  return results;
}

/** The inline script the consumer's build bundles from joki-ui/early, with the modules it is made of. */
function isBundledScript(value: unknown): value is { code: string; modules: string[] } {
  if (typeof value !== "object" || value === null || !("code" in value) || !("modules" in value)) return false;
  const { code, modules } = value;
  return typeof code === "string" && Array.isArray(modules) && modules.every((id) => typeof id === "string");
}

/** Every JavaScript file of a built app's assets, together. */
function readBundle(assets: string): string {
  return readdirSync(assets)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(join(assets, file), "utf8"))
    .join("\n");
}
