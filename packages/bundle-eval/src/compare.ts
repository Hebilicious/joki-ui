/**
 * Builds the same component families from each library with Vite for production, and prints the JavaScript that each
 * one adds to an app, in raw bytes, gzip and Brotli. It also writes the tables to `dist/results.md`, which Moon keeps
 * as the task's output: a second run with no changed input replays it instead of building again.
 *
 * Each build bundles one entry that imports the family's exports and keeps them. Per library:
 *
 * - the library with its own dependencies, Vue left out of the bundle;
 * - the same with the Vue runtime that mounts it: a Vapor app for joki-ui, a virtual-DOM app for the others;
 * - for joki-ui, also with XState left out, as in an app that already ships XState.
 *
 * The entries render no template, so the Vue runtime rows hold what the components and the app's mount need, not the
 * runtime code that real templates add. This is a comparison, not a check: it never fails on a size.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { build, type Rolldown } from "vite-plus";
import { libraries, scenarios, type Library } from "./libraries.ts";

interface Size {
  readonly raw: number;
  readonly gzip: number;
  readonly brotli: number;
}

const VUE = [/^vue$/, /^@vue\//];
const XSTATE = [/^xstate$/, /^@xstate\//];

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const entries = `${dist}entries/`;
mkdirSync(entries, { recursive: true });

/** The size of one production build of `exports` from `library`, with `external` left out of the bundle. */
async function measure(
  library: Library,
  exports: readonly string[],
  external: readonly RegExp[],
  mount: boolean,
): Promise<Size> {
  const names = exports.join(", ");
  const app = library.vapor ? "createVaporSSRApp" : "createSSRApp";
  const code = [
    `import { ${names} } from ${JSON.stringify(library.source)};`,
    `export default [${names}];`,
    ...(mount ? [`import { ${app} } from "vue";`, `${app}({}).mount("#app");`] : []),
  ].join("\n");
  const file = `${entries}${library.name.replace(/\W/g, "-")}-${exports.length}-${external.length}-${mount}.js`;
  writeFileSync(file, code);

  const result = await build({
    configFile: false,
    logLevel: "warn",
    mode: "production",
    // Vite's library mode leaves these to the app; an app's production build replaces them.
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      __VUE_OPTIONS_API__: "false",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
    },
    // joki-ui's built package resolves Vue and XState from its own folder: keep one copy of each, as an app does.
    resolve: {
      dedupe: ["vue", "@vue/runtime-vapor", "@vue/runtime-dom", "@vue/runtime-core", "@vue/reactivity", "@vue/shared"]
        .concat(["xstate", "@xstate/vue"]),
    },
    build: {
      write: false,
      minify: true,
      lib: { entry: file, formats: ["es"] },
      rolldownOptions: { external: [...external] },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as Rolldown.RolldownOutput[];
  const chunks = outputs.flatMap((output) => output.output).filter((output) => output.type === "chunk");
  const bytes = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk.code)));
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
}

const kB = (bytes: number) => (bytes / 1000).toFixed(1);

const lines = [
  "# Bundle size of headless Vue libraries",
  "",
  "kB of minified JavaScript; gzip and Brotli at their highest levels. See packages/bundle-eval/README.md.",
];
for (const [scenario, families] of Object.entries(scenarios)) {
  lines.push("", `## ${scenario}`, "", "| Build | raw | gzip | Brotli |", "| --- | ---: | ---: | ---: |");
  for (const library of libraries) {
    const exports = families.flatMap((family) => library.exports[family]);
    const rows: [string, Size][] = [
      [`${library.name}, Vue external`, await measure(library, exports, VUE, false)],
      [`${library.name} + Vue runtime`, await measure(library, exports, [], true)],
    ];
    if (library.vapor) {
      rows.push([`${library.name}, Vue and XState external`, await measure(library, exports, [...VUE, ...XSTATE], false)]);
    }
    for (const [name, size] of rows) lines.push(`| ${name} | ${kB(size.raw)} | ${kB(size.gzip)} | ${kB(size.brotli)} |`);
  }
}

const results = `${lines.join("\n")}\n`;
writeFileSync(`${dist}results.md`, results);
console.log(results);
