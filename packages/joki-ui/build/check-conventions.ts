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

// Vize compiles static event/model bindings on <component> or child components to `on*: () =>` getters without
// `[listenerGetters]`, which Vue 3.6.0-rc.20 does not unwrap; `v-bind` emits dynamic sources instead.
function findStaticComponentListeners(source: string): string[] {
  const templateMatch = /^<template\b[^>]*>([\s\S]*)^<\/template>/m.exec(source);
  if (!templateMatch?.[1]) return [];
  const template = templateMatch[1];
  const findings: string[] = [];

  let i = 0;
  while (i < template.length) {
    if (template.startsWith("<!--", i)) {
      const end = template.indexOf("-->", i + 4);
      i = end === -1 ? template.length : end + 3;
      continue;
    }
    if (template[i] !== "<" || i + 1 >= template.length) {
      i++;
      continue;
    }
    const next = template[i + 1];
    if (next === "/" || next === "!") {
      i++;
      continue;
    }
    const tagStart = i + 1;
    let j = tagStart;
    while (j < template.length && /[A-Za-z0-9_-]/.test(template[j] ?? "")) j++;
    const tagName = template.slice(tagStart, j);
    const isComponentTag = tagName === "component" || /^[A-Z]/.test(tagName) || tagName.includes("-");
    const attrsStart = j;

    let quote: string | null = null;
    while (j < template.length) {
      const ch = template[j];
      if (quote !== null) {
        if (ch === "\\" && j + 1 < template.length) {
          j += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      j++;
    }

    if (isComponentTag) {
      const attrs = template.slice(attrsStart, j);
      let k = 0;
      while (k < attrs.length) {
        while (k < attrs.length && /\s/.test(attrs[k] ?? "")) k++;
        if (k >= attrs.length || attrs[k] === "/") break;
        const nameStart = k;
        while (k < attrs.length && !/[\s=/>]/.test(attrs[k] ?? "")) k++;
        const name = attrs.slice(nameStart, k);
        while (k < attrs.length && /\s/.test(attrs[k] ?? "")) k++;
        if (attrs[k] === "=") {
          k++;
          while (k < attrs.length && /\s/.test(attrs[k] ?? "")) k++;
          const q = attrs[k];
          if (q === '"' || q === "'") {
            k++;
            while (k < attrs.length && attrs[k] !== q) {
              if (attrs[k] === "\\") k++;
              k++;
            }
            if (k < attrs.length) k++;
          } else {
            while (k < attrs.length && !/\s/.test(attrs[k] ?? "")) k++;
          }
        }
        if (
          name.startsWith("@") ||
          name.startsWith("v-on:") ||
          name === "v-on" ||
          name.startsWith("v-model") ||
          /^(:|v-bind:)on[A-Z]/.test(name)
        ) {
          findings.push(`<${tagName}> ${name}`);
        }
      }
    }

    i = j + 1;
  }

  return findings;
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

    for (const hit of findStaticComponentListeners(content)) {
      problems.push(`${rel}: bind listeners on ${hit} via v-bind instead of static event/model directives`);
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
