import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { VirtualMarkdownPage } from "vaporpress/vite";
import { componentCatalog, type ComponentDoc } from "./catalog/index.ts";
import { attribute, flags, properties } from "./catalog/style-hooks.ts";
import { highlightCode } from "./highlight.ts";

const demoStagePath = fileURLToPath(new URL("./components/DemoStage.vue", import.meta.url));
const demosDir = new URL("./demos/", import.meta.url);

const code = (value: string) => `\`${value}\``;
const escapeInlineHtml = (value: string) => value.replace(/<\/?[a-zA-Z][^>]*>/g, code);

function referenceGroup(title: string, rows: readonly string[]) {
  return ['<div class="reference-group">', "", `### ${title}`, "", ...rows, "", "</div>", ""];
}

function referenceRow(name: string, details: string, description: string, initial?: string) {
  const defaultValue = initial === undefined ? "" : ` *Default ${code(initial)}*`;
  const event = name.startsWith("@") ? ' <span class="event-kind">Event</span>' : "";
  return `- **${code(name)}**${event} ${details}${defaultValue} <span class="row-desc">${escapeInlineHtml(description)}</span>`;
}

function keycaps(label: string) {
  const [keys, qualifier] = label.split(" (");
  const alternatives = keys.split(" / ").map((chord) =>
    chord.split("+").map((key) => `<kbd>${key}</kbd>`).join(" + "),
  );
  return alternatives.join(" / ") + (qualifier ? ` (${qualifier}` : "");
}

async function renderComponentMarkdown(doc: ComponentDoc): Promise<VirtualMarkdownPage> {
  const demoFileUrl = new URL(`${doc.slug}.vue`, demosDir);
  const demoFilePath = fileURLToPath(demoFileUrl);
  const demoSource = readFileSync(demoFileUrl, "utf8").trimEnd();
  const demoCodeHtml = await highlightCode(demoSource, "vue");
  const safeCodeHtmlJson = JSON.stringify(demoCodeHtml).replaceAll("</", "<\\/");

  const lines: string[] = [
    "---",
    `title: ${JSON.stringify(doc.name)}`,
    `description: ${JSON.stringify(escapeInlineHtml(doc.summary))}`,
    `category: ${JSON.stringify(doc.category)}`,
    `pattern: ${JSON.stringify(doc.pattern)}`,
    "---",
    "",
    "<script setup>",
    `import DemoStage from ${JSON.stringify(demoStagePath)};`,
    `import Demo from ${JSON.stringify(demoFilePath)};`,
    `const codeHtml = ${safeCodeHtmlJson};`,
    "</script>",
    "",
    `# ${doc.name}`,
    "",
    '<div class="component-intro" data-search-ignore>',
    "",
    escapeInlineHtml(doc.summary),
    "",
    "</div>",
    "",
    '<div class="component-meta-row">',
    `  <span>Pattern <strong>${doc.pattern}</strong></span>`,
    `  <a data-search-ignore href="#exported-parts">${doc.parts.length} exported ${doc.parts.length === 1 ? "part" : "parts"} ↓</a>`,
    "</div>",
    "",
    `<DemoStage title=${JSON.stringify(doc.name)} filename=${JSON.stringify(`${doc.slug}.vue`)} :code-html="codeHtml">`,
    "  <Demo />",
    "</DemoStage>",
    "",
    "## Anatomy",
    "",
    "```vue",
    doc.anatomy.trimEnd(),
    "```",
    "",
    "## Exported Parts",
    "",
    ...doc.parts.map((part) => `- ${code(part)}`),
    "",
  ];

  if (doc.helpers?.length) {
    lines.push(`**Helpers** ${doc.helpers.map(code).join(", ")}`, "");
  }

  lines.push("## API Reference", "");
  for (const [part, props] of Map.groupBy(doc.props, (row) => row.part)) {
    const rows = props.map((row) => referenceRow(row.name, code(row.type), row.description, row.default));
    lines.push(...referenceGroup(code(part), rows));
  }

  if (doc.dataAttrs.length || doc.cssVars?.length) {
    lines.push("## Data Attributes & CSS", "");
    if (doc.dataAttrs.length) {
      const rows = doc.dataAttrs.map((item) => {
        const attr = typeof item === "string" ? attribute(item, flags[item], "present") : item;
        return referenceRow(attr.name, attr.values.map(code).join(" "), attr.description);
      });
      lines.push(...referenceGroup("Attribute selectors", rows));
    }
    if (doc.cssVars?.length) {
      const rows = doc.cssVars.map((name) => {
        const [value, description] = properties[name];
        return referenceRow(name, code(value), description);
      });
      lines.push(...referenceGroup("CSS custom properties", rows));
    }
  }

  if (doc.keyboard.length || doc.notes?.length) {
    lines.push("## Keyboard & Accessibility", "");
    if (doc.keyboard.length) {
      lines.push('<div class="shortcuts">', "", "| Key | Action |", "| --- | --- |");
      for (const row of doc.keyboard) {
        lines.push(`| ${keycaps(row.key)} | ${escapeInlineHtml(row.action)} |`);
      }
      lines.push("", "</div>", "");
    }
    for (const note of doc.notes ?? []) {
      lines.push(`- ${escapeInlineHtml(note)}`);
    }
  }

  return {
    path: `/components/${doc.slug}`,
    markdown: lines.join("\n"),
    watch: [demoFilePath],
  };
}

export async function buildComponentPages(): Promise<readonly VirtualMarkdownPage[]> {
  return Promise.all(componentCatalog.map((doc) => renderComponentMarkdown(doc)));
}
