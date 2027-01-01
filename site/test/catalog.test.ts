import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { highlight } from "../src/highlight.ts";
import { componentCatalog } from "../src/catalog/index.ts";

const indexPath = fileURLToPath(new URL("../../packages/joki-ui/src/index.ts", import.meta.url));
const demosDir = new URL("../src/demos/", import.meta.url);

test("every exported Joki* component in packages/joki-ui/src/index.ts is documented in the site catalog", () => {
  const indexSource = readFileSync(indexPath, "utf8");
  const exportedComponents = [...indexSource.matchAll(/export \{ default as (Joki[A-Za-z0-9]+) \}/g)]
    .map((match) => match[1])
    .filter((name): name is string => name !== undefined)
    .sort();

  const documentedParts = new Set<string>();
  const seenSlugs = new Set<string>();

  for (const doc of componentCatalog) {
    assert.ok(!seenSlugs.has(doc.slug), `Duplicate catalog slug: ${doc.slug}`);
    seenSlugs.add(doc.slug);

    const demoFile = fileURLToPath(new URL(`${doc.slug}.vue`, demosDir));
    assert.ok(existsSync(demoFile), `Missing live demo file for ${doc.slug}: ${demoFile}`);

    for (const part of doc.parts) {
      assert.ok(!documentedParts.has(part), `Duplicate documented part: ${part}`);
      documentedParts.add(part);
    }
  }

  const missing = exportedComponents.filter((name) => !documentedParts.has(name));
  const extra = [...documentedParts].filter((name) => !exportedComponents.includes(name));

  assert.deepEqual(missing, [], `Exported Joki* components missing from site catalog: ${missing.join(", ")}`);
  assert.deepEqual(extra, [], `Catalog documents non-existent Joki* components: ${extra.join(", ")}`);
  assert.equal(componentCatalog.length, 53);
  assert.equal(exportedComponents.length, 265);
});

test("Vue anatomy examples highlight nested tags and directives independently", async () => {
  const html = await highlight(
    '<JokiSelect>\n  <JokiSelectSearch v-model="query" />\n</JokiSelect>',
    "vue",
  );
  assert.match(html, />JokiSelectSearch<\/span>/);
  assert.match(html, />\s*v-model<\/span>/);
});
