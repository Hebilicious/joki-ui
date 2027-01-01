import { readFileSync } from "node:fs";
import type { CardInput } from "vaporpress/vite";

const icon = readFileSync(new URL("../public/favicon.svg", import.meta.url), "utf8");

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function wrapLines(text: string, width: number, maxLines = 3): string[] {
  const rows: string[] = [];
  for (const word of text.trim().split(/\s+/u)) {
    if (!word) continue;
    const last = rows.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= width) {
      rows[rows.length - 1] = `${last} ${word}`;
    } else if (rows.length < maxLines) {
      rows.push(word);
    } else {
      rows[rows.length - 1] = `${rows[rows.length - 1]}…`;
      break;
    }
  }
  return rows;
}

function renderLines(rows: readonly string[], x: number, y: number, step: number): string {
  return rows.map((line, index) => `<text x="${x}" y="${y + index * step}">${escapeXml(line)}</text>`).join("");
}

export function socialCard({ page }: CardInput): string {
  const home = page.path === "/";
  const isComponent = page.path.startsWith("/components/") && page.path !== "/components/";
  const section = home ? "VUE 3.6 VAPOR" : isComponent ? "COMPONENT" : page.path.startsWith("/components/") ? "CATALOG" : "DOCS";
  const titleRows = home ? [] : wrapLines(page.title, 20, 2);
  const descRows = home
    ? wrapLines("53 accessible component families, with XState v6 state machines for stateful interactions.", 36, 3)
    : wrapLines(page.description ?? "", 40, 3);
  const descY = home ? 420 : 230 + titleRows.length * 76 + 22;
  const badgeWidth = Math.round(section.length * 10.6 + 28);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <radialGradient id="glow" cx="78%" cy="32%" r="62%">
        <stop offset="0%" stop-color="#133d38"/>
        <stop offset="48%" stop-color="#0d1c2e"/>
        <stop offset="100%" stop-color="#080a0f"/>
      </radialGradient>
      <linearGradient id="jade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#38e8ff"/>
        <stop offset="100%" stop-color="#2ee6a6"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="#080a0f"/>
    <rect width="1200" height="630" fill="url(#glow)"/>
    <g opacity="0.16" stroke="#38e8ff" stroke-width="1">
      <path d="M720 0v630M840 0v630M960 0v630M1080 0v630"/>
      <path d="M660 120h540M660 240h540M660 360h540M660 480h540"/>
    </g>
    <g transform="translate(830 142)">
      <rect x="0" y="76" width="286" height="232" rx="18" fill="#0f131c" stroke="#354461" stroke-width="2" stroke-dasharray="8 6"/>
      <rect x="42" y="24" width="276" height="218" rx="18" fill="#131c2b" stroke="url(#jade)" stroke-width="2.5"/>
      <circle cx="72" cy="56" r="6" fill="#2ee6a6"/>
      <circle cx="94" cy="56" r="6" fill="#38e8ff"/>
      <circle cx="116" cy="56" r="6" fill="#ff9f43"/>
      <rect x="66" y="88" width="160" height="14" rx="7" fill="#2ee6a6" opacity="0.9"/>
      <rect x="66" y="118" width="224" height="10" rx="5" fill="#9aa7be" opacity="0.45"/>
      <rect x="66" y="140" width="192" height="10" rx="5" fill="#9aa7be" opacity="0.3"/>
      <rect x="66" y="176" width="108" height="36" rx="10" fill="url(#jade)"/>
      <rect x="186" y="176" width="104" height="36" rx="10" fill="#1f2738" stroke="#354461" stroke-width="1.5"/>
    </g>
    <g transform="translate(68 62)">${icon.replace("<svg ", '<svg width="46" height="46" ')}</g>
    <text x="130" y="94" font-family="JetBrains Mono" font-weight="600" font-size="24" fill="#d8e3f2">joki-ui</text>
    <rect x="256" y="68" width="${badgeWidth}" height="34" rx="17" fill="#0e2924" stroke="#2ee6a6" stroke-opacity="0.45"/>
    <text x="${256 + Math.round(badgeWidth / 2)}" y="91" text-anchor="middle" font-family="JetBrains Mono" font-weight="600" font-size="16" fill="#2ee6a6">${escapeXml(section)}</text>
    <g font-family="Space Grotesk" font-weight="700" fill="#f1f5fb" letter-spacing="-2.5">
      ${
        home
          ? '<text x="68" y="252" font-size="86">Headless UI for</text><text x="68" y="344" font-size="82">pure <tspan fill="url(#jade)">Vue Vapor</tspan></text>'
          : `<g font-size="68">${renderLines(titleRows, 68, 230, 76)}</g>`
      }
    </g>
    <g font-family="Space Grotesk" font-weight="400" font-size="${home ? 29 : 26}" fill="#9aa7be">
      ${renderLines(descRows, 68, descY, home ? 42 : 36)}
    </g>
    <path stroke="#232d40" stroke-width="2" d="M68 558h1064"/>
    <path stroke="url(#jade)" stroke-width="4" d="M68 558h96"/>
    <path stroke="#ff9f43" stroke-width="4" d="M1088 558h44"/>
    <text x="68" y="592" font-family="JetBrains Mono" font-weight="600" font-size="18" fill="#6b7891">TOP LAYER · XSTATE · WAI-ARIA · SSR + PRE-HYDRATION · NUXT · EFFECT V4</text>
  </svg>`;
}
