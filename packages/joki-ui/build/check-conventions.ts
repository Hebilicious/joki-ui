/**
 * Deterministic conventions check for packages/joki-ui:
 * - Every .vue SFC in src/ uses <script setup lang="ts"> (without explicit vapor, since Vize compiles client as Vapor
 *   and server as SSR).
 * - No asChild prop in src/.
 * - State attributes use data-state rather than ui-sdk boolean data-* attributes (data-open, data-checked, ...).
 * - CSS custom properties in src/ use the --joki- prefix.
 * - Every Joki*.vue in src/<family>/ is re-exported by name from src/index.ts, and src/index.ts has no default export.
 * - Every component family folder in src/ (excluding shared and early) has a matching tests/<family>/ folder with at
 *   least one .test.ts file.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = fileURLToPath(new URL("../", import.meta.url));
const srcDir = join(packageDir, "src");
const testsDir = join(packageDir, "tests");

const FORBIDDEN_DATA_ATTRS = new Set([
  "data-open",
  "data-closed",
  "data-checked",
  "data-unchecked",
  "data-active",
  "data-inactive",
  "data-on",
  "data-off",
  "data-pressed",
  "data-selected",
]);

const NON_FAMILY_DIRS = new Set(["shared", "early"]);

function walk(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

const problems: string[] = [];
const srcFiles = walk(srcDir);

for (const file of srcFiles) {
  const rel = relative(packageDir, file);
  const content = readFileSync(file, "utf8");

  if (file.endsWith(".vue")) {
    const scriptTag = /<script\b[^>]*>/.exec(content)?.[0];
    if (!scriptTag || !/^<script\s+setup\s+lang="ts"(?:\s|>)/.test(scriptTag)) {
      problems.push(`${rel}: SFC must use <script setup lang="ts">`);
    } else if (/\bvapor\b/.test(scriptTag)) {
      problems.push(`${rel}: omit explicit "vapor" on <script setup> (Vize compiles client as Vapor and server as SSR)`);
    }
  }

  if (file.endsWith(".vue") || file.endsWith(".ts")) {
    if (/\basChild\b/.test(content)) {
      problems.push(`${rel}: asChild is not used in joki-ui; render the part's own element with an \`as\` prop`);
    }

    for (const match of content.matchAll(/\b(data-[a-z0-9-]+)\b/g)) {
      const attr = match[1];
      if (attr && FORBIDDEN_DATA_ATTRS.has(attr)) {
        problems.push(`${rel}: use data-state instead of "${attr}"`);
      }
    }
  }

  if (file.endsWith(".vue") || file.endsWith(".ts") || file.endsWith(".css")) {
    for (const match of content.matchAll(/(?<![A-Za-z0-9_-])(--[a-z][a-z0-9-]*)(?=\s*[:),'"`])/g)) {
      const prop = match[1];
      if (prop && !prop.startsWith("--joki-")) {
        problems.push(`${rel}: CSS custom property "${prop}" must start with "--joki-"`);
      }
    }
  }
}

const indexPath = join(srcDir, "index.ts");
const indexContent = readFileSync(indexPath, "utf8");

if (/\bexport\s+default\b/.test(indexContent)) {
  problems.push("src/index.ts: use named exports only (no `export default`)");
}

const exportedComponents = new Set<string>();
for (const match of indexContent.matchAll(/export\s*\{\s*default\s+as\s+(Joki[A-Za-z0-9]+)\s*\}/g)) {
  if (match[1]) exportedComponents.add(match[1]);
}

for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || NON_FAMILY_DIRS.has(entry.name)) continue;

  const familyDir = join(srcDir, entry.name);
  for (const file of walk(familyDir)) {
    const name = basename(file);
    if (name.startsWith("Joki") && name.endsWith(".vue")) {
      const componentName = name.slice(0, -4);
      if (!exportedComponents.has(componentName)) {
        problems.push(`src/index.ts: missing named export for ${componentName} (${relative(packageDir, file)})`);
      }
    }
  }

  const familyTestDir = join(testsDir, entry.name);
  const testFiles = existsSync(familyTestDir)
    ? walk(familyTestDir).filter((file) => file.endsWith(".test.ts"))
    : [];
  if (testFiles.length === 0) {
    problems.push(`tests/${entry.name}/: missing browser test file (*.test.ts) for component family "${entry.name}"`);
  }
}

if (problems.length > 0) {
  console.error(`joki-ui conventions check failed with ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

console.log(
  `joki-ui conventions ok (${srcFiles.length} source files, ${exportedComponents.size} exported Joki* components).`,
);
