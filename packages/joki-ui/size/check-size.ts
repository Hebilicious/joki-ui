/**
 * Builds the docs-page fixture (`size/fixture`) with Vite for production, measures its JavaScript in Brotli and gzip,
 * and fails when the Brotli size passes the budget in `size/budget.json`.
 *
 * It builds the fixture twice: as is, and with `xstate` and `@xstate/vue` left out of the bundle (external). The
 * difference is what XState adds to the page.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import vize from "@vizejs/vite-plugin";
import { build, type Rolldown } from "vite-plus";

interface Budget {
  /** The most Brotli bytes the fixture's JavaScript may weigh. */
  readonly brotli: number;
}

interface Size {
  readonly raw: number;
  readonly gzip: number;
  readonly brotli: number;
}

const XSTATE = ["xstate", "@xstate/vue"];

const fixture = fileURLToPath(new URL("./fixture/", import.meta.url));
const budget: Budget = JSON.parse(readFileSync(new URL("./budget.json", import.meta.url), "utf8"));

/** The size of the fixture's JavaScript, every chunk together, each compressed at its tool's highest level. */
async function measure(external: readonly string[]): Promise<Size> {
  const result = await build({
    configFile: false,
    root: fixture,
    mode: "production",
    logLevel: "silent",
    plugins: [...vize({ configMode: false, scanPatterns: [], vapor: true })],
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

const withXState = await measure([]);
const withoutXState = await measure(XSTATE);

const rows: Record<string, Size> = {
  "with XState": withXState,
  "without XState (external)": withoutXState,
  "XState adds": {
    raw: withXState.raw - withoutXState.raw,
    gzip: withXState.gzip - withoutXState.gzip,
    brotli: withXState.brotli - withoutXState.brotli,
  },
};
console.table(rows);

const margin = budget.brotli - withXState.brotli;
if (margin < 0) {
  console.error(`The fixture's JavaScript is ${withXState.brotli} B Brotli, ${-margin} B over its budget of ${budget.brotli} B.`);
  process.exitCode = 1;
} else {
  console.log(`The fixture's JavaScript is ${withXState.brotli} B Brotli, ${margin} B under its budget of ${budget.brotli} B.`);
}
