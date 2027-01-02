import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER_CONDITIONS = ["node", "workerd", "edge-light", "deno", "bun", "worker"] as const;
const SERVER_SUBPATHS = [".", "./color", "./effect", "./token"] as const;

interface ExportEntryObject {
  readonly types?: string;
  readonly default?: string;
  readonly [condition: string]: string | undefined;
}

type ExportMap = Record<string, string | ExportEntryObject>;

function readPublishedExports(pkgJsonPath: string): ExportMap {
  const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as {
    readonly exports?: ExportMap;
    readonly publishConfig?: { readonly exports?: ExportMap };
  };
  const exportsMap = pkg.publishConfig?.exports ?? pkg.exports;
  if (!exportsMap) {
    throw new Error(`${pkgJsonPath} is missing exports`);
  }
  return exportsMap;
}

function walkDts(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkDts(full));
    else if (entry.name.endsWith(".d.ts")) out.push(full);
  }
  return out.sort();
}

function toPosix(pathValue: string): string {
  return pathValue.replaceAll("\\", "/");
}

function resolveDtsTarget(typesDir: string, fromRel: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  let target = toPosix(normalize(join(dirname(fromRel), spec)));
  if (target.endsWith(".js")) target = `${target.slice(0, -3)}.d.ts`;
  else if (target.endsWith(".ts") && !target.endsWith(".d.ts")) target = `${target.slice(0, -3)}.d.ts`;
  else if (target.endsWith(".vue")) target = `${target}.d.ts`;
  else if (!target.endsWith(".d.ts")) target = `${target}.d.ts`;

  if (existsSync(join(typesDir, target))) return target;
  const indexCandidate = target.replace(/\.d\.ts$/, "/index.d.ts");
  if (existsSync(join(typesDir, indexCandidate))) return indexCandidate;
  return null;
}

function entrypointDtsFiles(exportsMap: ExportMap): { readonly subpath: string; readonly rel: string }[] {
  const entries: { readonly subpath: string; readonly rel: string }[] = [];
  for (const subpath of Object.keys(exportsMap).sort()) {
    const entry = exportsMap[subpath];
    if (typeof entry !== "object" || entry === null || typeof entry.types !== "string") continue;
    const rel = entry.types.replace(/^\.\/dist\/types\//, "");
    entries.push({ subpath, rel });
  }
  return entries;
}

function walkPublicDtsGraph(
  typesDir: string,
  entrypoints: readonly { readonly subpath: string; readonly rel: string }[],
): Map<string, string> {
  const visited = new Map<string, string>();
  const visit = (rel: string): void => {
    if (visited.has(rel) || rel === "__vize_helpers.d.ts" || rel.endsWith("/__vize_helpers.d.ts")) return;
    const full = join(typesDir, rel);
    if (!existsSync(full)) return;
    const content = readFileSync(full, "utf8");
    visited.set(rel, content);
    for (const match of content.matchAll(/(?:from|import\()\s*["'](\.[^"']+)["']/g)) {
      const target = resolveDtsTarget(typesDir, rel, match[1]!);
      if (target !== null) visit(target);
    }
  };
  for (const { rel } of entrypoints) visit(rel);
  return visited;
}

export function verifyDtsHygiene(typesDir: string, pkgJsonPath: string): void {
  const exportsMap = readPublishedExports(pkgJsonPath);

  if (exportsMap["./package.json"] !== "./package.json") {
    throw new Error(`${pkgJsonPath}: exports["./package.json"] must be "./package.json"`);
  }

  for (const subpath of SERVER_SUBPATHS) {
    const entry = exportsMap[subpath];
    if (typeof entry !== "object" || entry === null) {
      throw new Error(`${pkgJsonPath}: exports["${subpath}"] must be a conditional export object`);
    }
    const keys = Object.keys(entry);
    const browserIndex = keys.indexOf("browser");
    const nodeIndex = keys.indexOf("node");
    if (browserIndex === -1 || nodeIndex === -1 || browserIndex > nodeIndex) {
      throw new Error(`${pkgJsonPath}: exports["${subpath}"] must declare "browser" before "node"`);
    }
    if (typeof entry.default !== "string" || !entry.default.startsWith("./dist/client/")) {
      throw new Error(`${pkgJsonPath}: exports["${subpath}"].default must point to ./dist/client/*`);
    }
    if (entry.browser !== entry.default) {
      throw new Error(
        `${pkgJsonPath}: exports["${subpath}"].browser must match default "${entry.default}" (got ${JSON.stringify(entry.browser)})`,
      );
    }
    const expectedServer = entry.node;
    if (typeof expectedServer !== "string" || !expectedServer.startsWith("./dist/server/")) {
      throw new Error(`${pkgJsonPath}: exports["${subpath}"].node must point to ./dist/server/*`);
    }
    for (const condition of SERVER_CONDITIONS) {
      if (entry[condition] !== expectedServer) {
        throw new Error(
          `${pkgJsonPath}: exports["${subpath}"]["${condition}"] must be "${expectedServer}" (got ${JSON.stringify(entry[condition])})`,
        );
      }
    }
  }

  const tsSpecifierHits: string[] = [];
  for (const file of walkDts(typesDir)) {
    const content = readFileSync(file, "utf8");
    const rel = toPosix(relative(typesDir, file));
    for (const match of content.matchAll(/(?:from|import\()\s*["']([^"']+\.ts)["']/g)) {
      if (!match[1]?.endsWith(".d.ts")) {
        tsSpecifierHits.push(`${rel}: ${match[0]}`);
      }
    }
  }
  if (tsSpecifierHits.length > 0) {
    throw new Error(`Found .ts import specifiers in emitted .d.ts files:\n- ${tsSpecifierHits.join("\n- ")}`);
  }

  const leakedMachines: string[] = [];
  const leakedXState: string[] = [];
  for (const [rel, content] of walkPublicDtsGraph(typesDir, entrypointDtsFiles(exportsMap))) {
    if (/(?:^|\/)[^/]*machine\.d\.ts$/.test(rel)) leakedMachines.push(rel);
    if (/(?:from|import\()\s*["'](?:xstate|@xstate\/)/.test(content)) leakedXState.push(rel);
  }

  if (leakedMachines.length > 0 || leakedXState.length > 0) {
    const details = [
      ...leakedMachines.map((file) => `reachable machine declaration: ${file}`),
      ...leakedXState.map((file) => `reachable xstate reference: ${file}`),
    ];
    throw new Error(`Public .d.ts graph leaks XState internals:\n- ${details.join("\n- ")}`);
  }
}

function normalizeEol(text: string): string {
  return text.replaceAll("\r\n", "\n").trim();
}

function extractVueComponentSurface(content: string): string {
  const normalized = normalizeEol(content);
  const internalStart = normalized.search(/^(?:type \$|type \w+Instance =|declare const __vize_component__)/m);
  const header = internalStart === -1 ? normalized : normalized.slice(0, internalStart);
  return header
    .split("\n")
    .filter((line) => !line.includes("__vize_helpers"))
    .join("\n")
    .trim();
}

export function buildApiSnapshot(typesDir: string, pkgJsonPath: string): string {
  const exportsMap = readPublishedExports(pkgJsonPath);
  const entrypoints = entrypointDtsFiles(exportsMap);
  const entrypointSet = new Set(entrypoints.map((entry) => entry.rel));
  const graph = walkPublicDtsGraph(typesDir, entrypoints);
  const sections: string[] = [];

  sections.push("# joki-ui Public API Snapshot\n");
  sections.push("## Package Exports\n");
  sections.push(JSON.stringify(exportsMap, null, 2));

  sections.push("\n## Entrypoints");
  for (const { subpath, rel } of entrypoints) {
    const content = normalizeEol(graph.get(rel) ?? readFileSync(join(typesDir, rel), "utf8"));
    sections.push(`\n### ${subpath} (${rel})\n`);
    sections.push(content);
  }

  const vueFiles: string[] = [];
  const tsFiles: string[] = [];
  for (const rel of graph.keys()) {
    if (entrypointSet.has(rel)) continue;
    if (rel.endsWith(".vue.d.ts")) vueFiles.push(rel);
    else tsFiles.push(rel);
  }

  sections.push("\n## Components");
  for (const rel of vueFiles.sort()) {
    sections.push(`\n### ${rel}\n`);
    sections.push(extractVueComponentSurface(graph.get(rel)!));
  }

  sections.push("\n## Exported Modules");
  for (const rel of tsFiles.sort()) {
    sections.push(`\n### ${rel}\n`);
    sections.push(normalizeEol(graph.get(rel)!));
  }

  return `${sections.join("\n")}\n`;
}

export function verifyApiSnapshot(typesDir: string, pkgJsonPath: string, snapshotPath: string): void {
  const actual = buildApiSnapshot(typesDir, pkgJsonPath);
  if (!existsSync(snapshotPath)) {
    throw new Error(
      `Missing public API snapshot at ${snapshotPath}. Run: node packages/joki-ui/build/api-snapshot.ts --update`,
    );
  }
  const expected = readFileSync(snapshotPath, "utf8").replaceAll("\r\n", "\n");
  if (actual === expected) return;

  const actualLines = actual.split("\n");
  const expectedLines = expected.split("\n");
  const limit = Math.max(actualLines.length, expectedLines.length);
  let firstDiff = 0;
  while (firstDiff < limit && actualLines[firstDiff] === expectedLines[firstDiff]) {
    firstDiff += 1;
  }
  const contextStart = Math.max(0, firstDiff - 2);
  const previewExpected = expectedLines.slice(contextStart, firstDiff + 5).join("\n");
  const previewActual = actualLines.slice(contextStart, firstDiff + 5).join("\n");
  throw new Error(
    `Public API snapshot mismatch at line ${firstDiff + 1}.\n` +
      `If this public API change is intentional, update it with:\n` +
      `  node packages/joki-ui/build/api-snapshot.ts --update\n\n` +
      `Expected:\n${previewExpected}\n\nActual:\n${previewActual}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const packageDir = fileURLToPath(new URL("../", import.meta.url));
  const typesDir = join(packageDir, "dist/types");
  const pkgJsonPath = join(packageDir, "package.json");
  const snapshotPath = join(packageDir, "build/public-api.snapshot.txt");

  verifyDtsHygiene(typesDir, pkgJsonPath);
  if (process.argv.includes("--update")) {
    writeFileSync(snapshotPath, buildApiSnapshot(typesDir, pkgJsonPath));
    console.log(`Updated ${snapshotPath}.`);
  } else {
    verifyApiSnapshot(typesDir, pkgJsonPath, snapshotPath);
    console.log(`Public API snapshot and .d.ts hygiene ok (${snapshotPath}).`);
  }
}
