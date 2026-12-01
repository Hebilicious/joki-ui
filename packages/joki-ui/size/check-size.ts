/**
 * Builds the same docs page twice, with joki-ui (`size/joki-ui`) and with ui-sdk (`size/ui-sdk`), with Vite for
 * production, and fails unless joki-ui's JavaScript is smaller than ui-sdk's in every comparison: the whole page, and
 * the library with Vue left out of the bundle, each in raw bytes, gzip and Brotli.
 *
 * ui-sdk is the reference, pinned in the workspace catalog: the check moves with it, so there is no budget to keep.
 * It also prints what XState adds to joki-ui's page. With GITHUB_STEP_SUMMARY set (in CI), it writes the table there.
 */
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import vize from "@vizejs/vite-plugin";
import { build, type Rolldown } from "vite-plus";

interface Size {
  readonly raw: number;
  readonly gzip: number;
  readonly brotli: number;
}

interface Page {
  /** The fixture's folder. */
  readonly root: string;
  /** Whether its single-file components compile in Vapor mode. */
  readonly vapor: boolean;
}

const VUE = ["vue", /^@vue\//];
const XSTATE = ["xstate", "@xstate/vue"];

const joki: Page = { root: fileURLToPath(new URL("./joki-ui/", import.meta.url)), vapor: true };
const uiSdk: Page = { root: fileURLToPath(new URL("./ui-sdk/", import.meta.url)), vapor: false };

/** The size of a page's JavaScript, every chunk together, each compressed at its tool's highest level. */
async function measure(page: Page, external: readonly (string | RegExp)[]): Promise<Size> {
  const result = await build({
    configFile: false,
    root: page.root,
    mode: "production",
    logLevel: "silent",
    plugins: [...vize({ configMode: false, scanPatterns: [], vapor: page.vapor })],
    build: { write: false, rolldownOptions: { external: [...external] } },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as Rolldown.RolldownOutput[];
  const code = outputs.flatMap((output) => output.output).filter((file) => file.type === "chunk");
  const bytes = Buffer.concat(code.map((chunk) => Buffer.from(chunk.code)));
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
}

const [jokiPage, jokiLibrary, jokiAlone, uiSdkPage, uiSdkLibrary] = await Promise.all([
  measure(joki, []),
  measure(joki, VUE),
  measure(joki, [...VUE, ...XSTATE]),
  measure(uiSdk, []),
  measure(uiSdk, VUE),
]);

/** Each comparison that must hold: joki-ui's build against ui-sdk's build of the same thing. */
const comparisons = [
  { name: "the whole page", joki: jokiPage, uiSdk: uiSdkPage },
  { name: "the library, Vue left external", joki: jokiLibrary, uiSdk: uiSdkLibrary },
];

const rows: Record<string, Size> = {
  "joki-ui: the whole page (Vapor app)": jokiPage,
  "ui-sdk: the whole page (virtual-DOM app)": uiSdkPage,
  "joki-ui with XState, Vue external": jokiLibrary,
  "ui-sdk, Vue external": uiSdkLibrary,
  "joki-ui alone, Vue and XState external": jokiAlone,
};
console.table(rows);

const failures = comparisons.flatMap((comparison) =>
  (["raw", "gzip", "brotli"] as const)
    .filter((unit) => comparison.joki[unit] >= comparison.uiSdk[unit])
    .map(
      (unit) =>
        `${comparison.name}, ${unit}: joki-ui ${comparison.joki[unit]} B is not smaller than ui-sdk ${comparison.uiSdk[unit]} B.`,
    ),
);

const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const lines = [
    "### joki-ui against ui-sdk: JavaScript of the same docs page",
    "",
    "| Build | raw | gzip | Brotli |",
    "| --- | ---: | ---: | ---: |",
    ...Object.entries(rows).map(([name, size]) => `| ${name} | ${size.raw} | ${size.gzip} | ${size.brotli} |`),
    "",
    ...(failures.length > 0 ? failures.map((failure) => `- ${failure}`) : ["joki-ui is smaller in every comparison."]),
    "",
  ];
  appendFileSync(summary, lines.join("\n"));
}

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
} else {
  for (const comparison of comparisons) {
    console.log(
      `${comparison.name}: joki-ui ${comparison.joki.brotli} B Brotli, ui-sdk ${comparison.uiSdk.brotli} B Brotli.`,
    );
  }
}
