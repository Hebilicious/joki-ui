import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { VirtualMarkdownPage } from "vaporpress/vite";
import { componentCatalog, type ComponentDoc } from "./catalog/index.ts";
import { highlightCode } from "./highlight.ts";

const demoStagePath = fileURLToPath(new URL("./components/DemoStage.vue", import.meta.url));
const demosDir = new URL("./demos/", import.meta.url);

const escapeInlineHtml = (value: string): string =>
  value.replace(/<\/?[a-zA-Z][^>]*>/g, (match) => `\`${match}\``);

const escapeCodeCell = (value: string): string => value.replaceAll("|", "\\|").replaceAll("\n", " ");
const escapeProseCell = (value: string): string => escapeInlineHtml(value).replaceAll("|", "\\|").replaceAll("\n", " ");

async function renderComponentMarkdown(doc: ComponentDoc): Promise<VirtualMarkdownPage> {
  const demoFileUrl = new URL(`${doc.slug}.vue`, demosDir);
  const demoFilePath = fileURLToPath(demoFileUrl);
  const demoSource = readFileSync(demoFileUrl, "utf8").trimEnd();
  const demoCodeHtml = await highlightCode(demoSource, "vue");
  const safeCodeHtmlJson = JSON.stringify(demoCodeHtml).replaceAll("</", "<\\/");

  const lines: string[] = [
    "---",
    `title: ${JSON.stringify(doc.name)}`,
    `description: ${JSON.stringify(doc.summary)}`,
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
    escapeInlineHtml(doc.summary),
    "",
    '<div class="component-meta-row" data-search-ignore>',
    `  <span class="meta-badge">Pattern: <strong>${doc.pattern}</strong></span>`,
    `  <span class="meta-badge">Exports: <strong>${doc.parts.length}</strong> ${doc.parts.length === 1 ? "part" : "parts"}</span>`,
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
    doc.parts.map((part) => `\`${part}\``).join(" · "),
  ];

  if (doc.helpers && doc.helpers.length > 0) {
    lines.push("", `Helpers: ${doc.helpers.map((helper) => `\`${helper}\``).join(" · ")}`);
  }

  lines.push(
    "",
    "## API Reference",
    "",
    "| Prop / Event | Part | Type | Default | Description |",
    "| --- | --- | --- | --- | --- |",
  );

  for (const row of doc.props) {
    lines.push(
      `| \`${escapeCodeCell(row.name)}\` | ${row.part ? `\`${escapeCodeCell(row.part)}\`` : "—"} | \`${escapeCodeCell(row.type)}\` | ${row.default ? `\`${escapeCodeCell(row.default)}\`` : "—"} | ${escapeProseCell(row.description)} |`,
    );
  }

  if (doc.dataAttrs.length > 0 || (doc.cssVars && doc.cssVars.length > 0)) {
    lines.push("", "## Data Attributes & CSS", "");
    if (doc.dataAttrs.length > 0) {
      lines.push(`**Data attributes:** ${doc.dataAttrs.map((attr) => `\`${attr}\``).join(", ")}`, "");
    }
    if (doc.cssVars && doc.cssVars.length > 0) {
      lines.push(`**CSS custom properties:** ${doc.cssVars.map((cssVar) => `\`${cssVar}\``).join(", ")}`, "");
    }
  }

  if (doc.keyboard.length > 0 || (doc.notes && doc.notes.length > 0)) {
    lines.push("", "## Keyboard & Accessibility", "");
    if (doc.keyboard.length > 0) {
      lines.push("| Key | Action |", "| --- | --- |");
      for (const row of doc.keyboard) {
        lines.push(`| \`${escapeCodeCell(row.key)}\` | ${escapeProseCell(row.action)} |`);
      }
      lines.push("");
    }
    if (doc.notes && doc.notes.length > 0) {
      for (const note of doc.notes) {
        lines.push(`- ${escapeInlineHtml(note)}`);
      }
      lines.push("");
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
