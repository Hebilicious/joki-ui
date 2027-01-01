import { createHighlighter, type Highlighter } from "shiki";

const langs = ["vue", "vue-html", "ts", "css", "sh", "yaml", "text"] as const;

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

const parseTitle = (meta: string | undefined): string | undefined => meta?.match(/title="([^"]+)"/)?.[1];

export async function highlightCode(code: string, language: string): Promise<string> {
  const normalized = language.toLowerCase();
  const highlighter = await getHighlighter();
  const lang = highlighter.getLoadedLanguages().includes(normalized) ? normalized : "text";
  const raw = highlighter.codeToHtml(code.trimEnd(), {
    lang: lang === "vue" && !/^\s*<(?:script|template|style)\b/.test(code) ? "vue-html" : lang,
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
  const copyButton = '<button type="button" class="copy-code" data-search-ignore aria-label="Copy code"><span>Copy</span></button>';
  if (title) {
    return `<figure class="code-frame" data-language="${langAttr}"><figcaption><span>${escapeHtml(title)}</span>${copyButton}</figcaption>${html}</figure>`;
  }
  return `<div class="code-block" data-language="${langAttr}">${copyButton}${html}</div>`;
}
