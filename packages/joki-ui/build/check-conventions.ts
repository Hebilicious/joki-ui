import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "vue/compiler-sfc";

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

const RUN_TOGETHER_DATA_ATTRS = new Set(["data-capslock"]);
const MULTI_AXIS_SECOND_MODELS = new Set(["month", "open", "visible", "expanded"]);
const SINGLE_DELAY_ALLOWLIST = new Set(["src/avatar/JokiAvatarFallback.vue"]);

const NON_FAMILY_DIRS = new Set(["shared", "early", "effect", "nuxt", "color", "token"]);

const SHARED_PLACEMENT_CSS_VARS = new Set([
  "--joki-offset",
  "--joki-padding",
  "--joki-anchor-width",
  "--joki-available-height",
  "--joki-transform-origin",
]);
function walk(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

function findStaticComponentListeners(source: string, filename: string): string[] {
  const { descriptor } = parse(source, { filename });
  const root = descriptor.template?.ast;
  if (!root) return [];

  const findings: string[] = [];
  const visit = (nodes: typeof root.children): void => {
    for (const node of nodes) {
      if (node.type !== 1) continue;
      if (node.tagType === 1) {
        for (const prop of node.props) {
          if (prop.type !== 7) continue;
          const isOn = prop.name === "on";
          const isModel = prop.name === "model";
          const isBoundOnProp = prop.name === "bind" && prop.arg?.type === 4 && /^on[A-Z]/.test(prop.arg.content);
          if (isOn || isModel || isBoundOnProp) {
            findings.push(`<${node.tag}> ${prop.rawName ?? prop.name}`);
          }
        }
      }
      visit(node.children);
    }
  };

  visit(root.children);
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
      problems.push(`${rel}: omit explicit "vapor" on <script setup> (@vitejs/plugin-vue compiles client as Vapor and server as SSR)`);
    }

    for (const hit of findStaticComponentListeners(content, rel)) {
      problems.push(`${rel}: bind listeners on ${hit} via v-bind instead of static event/model directives`);
    }

    if (/\bdefineModel\s*(?:<|\()/.test(content)) {
      problems.push(`${rel}: use useControllable with explicit props/emits instead of defineModel`);
    }

    const updateModels = [...content.matchAll(/["']update:([A-Za-z0-9]+)["']\s*:/g)]
      .map((match) => match[1])
      .filter((name): name is string => Boolean(name));
    const uniqueUpdateModels = new Set(updateModels);
    if (uniqueUpdateModels.size > 0) {
      const defaultsBlock = /withDefaults\s*\([\s\S]*?,\s*\{([\s\S]*?)\}\s*\)/.exec(content)?.[1] ?? "";
      for (const propName of uniqueUpdateModels) {
        if (!new RegExp(`\\b${propName}\\s*:\\s*undefined\\b`).test(defaultsBlock)) {
          problems.push(`${rel}: controllable prop "${propName}" must default to undefined in withDefaults`);
        }
      }
      if (uniqueUpdateModels.has("modelValue")) {
        for (const axis of uniqueUpdateModels) {
          if (axis !== "modelValue" && !MULTI_AXIS_SECOND_MODELS.has(axis)) {
            problems.push(`${rel}: avoid dual modelValue + named alias model "update:${axis}" (use only the named v-model)`);
          }
        }
      }
      if (uniqueUpdateModels.has("modelValue") && /\bdefault(?:Layout|Page)\b/.test(content)) {
        problems.push(`${rel}: pair defaultLayout/defaultPage with a named v-model instead of modelValue`);
      }
    }

    if (/\breadonly\s+delay\??\s*:/.test(content) && !SINGLE_DELAY_ALLOWLIST.has(rel.replaceAll("\\", "/"))) {
      problems.push(`${rel}: use "openDelay"/"closeDelay" instead of bare "delay"`);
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
      if (attr && RUN_TOGETHER_DATA_ATTRS.has(attr)) {
        problems.push(`${rel}: use kebab-case data-* attribute instead of "${attr}"`);
      }
    }

    for (const match of content.matchAll(/export\s+interface\s+([A-Za-z0-9]+Details)\b[^{]*\{([\s\S]*?)\n\}/g)) {
      const iface = match[1];
      const body = match[2] ?? "";
      if (/\b(?:preventDefault|defaultPrevented)\b/.test(body)) {
        problems.push(`${rel}: ${iface} must use cancel()/canceled instead of preventDefault/defaultPrevented`);
      }
    }

    for (const match of content.matchAll(/export\s+type\s+([A-Za-z0-9]+ChangeReason)\s*=\s*([\s\S]*?);/g)) {
      const name = match[1];
      const body = (match[2] ?? "").trim();
      const inheritsExtensible = /^[A-Za-z0-9]+ChangeReason$/.test(body);
      if (!inheritsExtensible && !body.includes("(string & {})")) {
        problems.push(`${rel}: ${name} must include "(string & {})" so minor 1.x releases can add reasons`);
      }
    }
  }

  if (file.endsWith(".vue") || file.endsWith(".ts") || file.endsWith(".css")) {
    const relFromSrc = relative(srcDir, file).replaceAll("\\", "/");
    const topDir = relFromSrc.includes("/") ? relFromSrc.slice(0, relFromSrc.indexOf("/")) : null;
    const familyPrefix = topDir !== null && !NON_FAMILY_DIRS.has(topDir) ? `--joki-${topDir}-` : null;

    for (const match of content.matchAll(/(?<![A-Za-z0-9_-])(--[a-z][a-z0-9-]*)(?=\s*[:),'"`])/g)) {
      const prop = match[1];
      if (!prop) continue;
      if (!prop.startsWith("--joki-")) {
        problems.push(`${rel}: CSS custom property "${prop}" must start with "--joki-"`);
      } else if (
        familyPrefix !== null &&
        !SHARED_PLACEMENT_CSS_VARS.has(prop) &&
        !prop.startsWith(familyPrefix)
      ) {
        problems.push(
          `${rel}: component-scoped CSS custom property "${prop}" must start with "${familyPrefix}"`,
        );
      }
    }
  }
}

const indexPath = join(srcDir, "index.ts");
const indexContent = readFileSync(indexPath, "utf8");

if (/\bexport\s+default\b/.test(indexContent)) {
  problems.push("src/index.ts: use named exports only (no `export default`)");
}

for (const match of indexContent.matchAll(/export\s+type\s*\{([\s\S]*?)\}/g)) {
  const block = match[1] ?? "";
  for (const nameMatch of block.matchAll(/\b(Joki[A-Za-z0-9]+)\b/g)) {
    problems.push(`src/index.ts: non-component type export "${nameMatch[1]}" must not carry the "Joki" prefix`);
  }
}
for (const match of indexContent.matchAll(/\btype\s+(Joki[A-Za-z0-9]+)\b/g)) {
  problems.push(`src/index.ts: non-component type export "${match[1]}" must not carry the "Joki" prefix`);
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

const nuxtComponentsPath = join(srcDir, "nuxt/components.ts");
const nuxtComponentsContent = readFileSync(nuxtComponentsPath, "utf8");
const nuxtComponents = new Set<string>();
for (const match of nuxtComponentsContent.matchAll(/"(Joki[A-Za-z0-9]+)"/g)) {
  if (match[1]) nuxtComponents.add(match[1]);
}
for (const name of exportedComponents) {
  if (!nuxtComponents.has(name)) {
    problems.push(`src/nuxt/components.ts: missing auto-import registration for ${name}`);
  }
}
for (const name of nuxtComponents) {
  if (!exportedComponents.has(name)) {
    problems.push(`src/nuxt/components.ts: unknown component ${name} (not exported by src/index.ts)`);
  }
}

const nuxtPagePath = join(packageDir, "consumer/nuxt/pages/index.vue");
if (!existsSync(nuxtPagePath)) {
  problems.push("consumer/nuxt/pages/index.vue: missing Nuxt consumer page for exported component sync check");
} else {
  const nuxtPageContent = readFileSync(nuxtPagePath, "utf8");
  const nuxtPageComponents = new Set<string>();
  for (const match of nuxtPageContent.matchAll(/<(Joki[A-Za-z0-9]+)\b/g)) {
    if (match[1]) nuxtPageComponents.add(match[1]);
  }
  for (const name of exportedComponents) {
    if (!nuxtPageComponents.has(name)) {
      problems.push(`consumer/nuxt/pages/index.vue: missing render check for exported component ${name}`);
    }
  }
  for (const name of nuxtPageComponents) {
    if (!exportedComponents.has(name)) {
      problems.push(`consumer/nuxt/pages/index.vue: unknown component ${name} (not exported by src/index.ts)`);
    }
  }
}

if (problems.length > 0) {
  console.error(`joki-ui conventions check failed with ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

console.log(
  `joki-ui conventions ok (${srcFiles.length} source files, ${exportedComponents.size} exported Joki* components).`,
);
