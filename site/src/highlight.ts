import { createHighlighter, type Highlighter } from "shiki";

const langs = ["vue", "ts", "tsx", "js", "css", "html", "sh", "yaml", "json", "md", "text"] as const;
const langAliases: Record<string, string> = {
  bash: "sh",
  shell: "sh",
  zsh: "sh",
  typescript: "ts",
  javascript: "js",
  markdown: "md",
  plaintext: "text",
  txt: "text",
};

let highlighterPromise: Promise<Highlighter> | undefined;

const getHighlighter = (): Promise<Highlighter> => {
  highlighterPromise ??= createHighlighter({
    themes: ["github-light", "github-dark-default"],
    langs: [...langs],
  });
  return highlighterPromise;
};

const escapeHtml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const parseTitle = (meta: string | undefined): string | undefined => {
  if (!meta) return undefined;
  const quoted = meta.match(/title="([^"]+)"/);
  if (quoted?.[1]) return quoted[1];
  const single = meta.match(/title='([^']+)'/);
  return single?.[1];
};

export async function highlightCode(code: string, language: string): Promise<string> {
  const normalized = langAliases[language.toLowerCase()] ?? language.toLowerCase();
  const highlighter = await getHighlighter();
  const loaded = highlighter.getLoadedLanguages();
  const lang = loaded.includes(normalized) ? normalized : "text";
  const raw = highlighter.codeToHtml(code.trimEnd(), {
    lang,
    themes: { light: "github-light", dark: "github-dark-default" },
    defaultColor: "light-dark()",
  });
  return raw.replace("<pre ", `<pre data-language="${escapeHtml(lang)}" `);
}

export async function highlight(code: string, language: string, meta?: string): Promise<string> {
  const lang = language || "text";
  const html = await highlightCode(code, lang);
  const title = parseTitle(meta);
  const langAttr = escapeHtml(lang);
  const copyButton = '<button type="button" class="copy-code" aria-label="Copy code"><span>Copy</span></button>';
  if (title) {
    return `<figure class="code-frame" data-language="${langAttr}"><figcaption><span>${escapeHtml(title)}</span>${copyButton}</figcaption>${html}</figure>`;
  }
  return `<div class="code-block" data-language="${langAttr}">${copyButton}${html}</div>`;
}
