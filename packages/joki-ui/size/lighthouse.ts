/**
 * Lighthouse on the same docs page built with joki-ui (`size/joki-ui`) and with ui-sdk (`size/ui-sdk`).
 *
 * `node size/lighthouse.ts run <dir> [ui-sdk-first]` builds both pages for production, rendered on the server and
 * hydrated in the browser as a site serves them, serves them, and runs Lighthouse's performance category on each in
 * Playwright's Chromium in each mode: `mobile`, Lighthouse's default (a phone, with simulated throttling), and
 * `unthrottled` (no throttling: what the page itself takes on the runner). It writes each full report to
 * `<dir>/<page>.<mode>.json` and what Lighthouse measured (trace, network log) to `<dir>/<page>.<mode>.artifacts/`. CI
 * runs it in parallel jobs, alternating which page goes first.
 *
 * `node size/lighthouse.ts compare <dir>` reads every report under `<dir>` and, for each mode, prints the median and
 * every run of each metric for each page. It fails a metric only when every joki-ui run is worse than every ui-sdk
 * run: under simulated throttling, First Contentful Paint and the metrics that follow it sit at the same network
 * floor for both pages, so their medians differ by noise, and a median comparison would fail on a tie. ui-sdk
 * measured in the same CI run is the reference: there is no fixed target or tolerance. With GITHUB_STEP_SUMMARY set,
 * it writes the tables there.
 */
import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vize from "@vizejs/vite-plugin";
import lighthouse from "lighthouse";
import { chromium } from "playwright";
import { build } from "vite-plus";

interface Page {
  readonly name: "joki-ui" | "ui-sdk";
  /** The fixture's folder. */
  readonly root: string;
  /** Whether its single-file components compile in Vapor mode. */
  readonly vapor: boolean;
}

interface Metric {
  /** The Lighthouse audit that measures it, or `score` for the performance score. */
  readonly audit: string;
  readonly label: string;
  /** Whether a higher value is better: only the score. */
  readonly higherIsBetter: boolean;
}

/** The parts of a Lighthouse report that the comparison reads. */
interface Report {
  readonly categories: { readonly performance?: { readonly score: number | null } };
  readonly audits: Record<string, { readonly numericValue?: number }>;
  readonly runtimeError?: { readonly message: string };
}

const METRICS: readonly Metric[] = [
  { audit: "score", label: "Performance score", higherIsBetter: true },
  { audit: "first-contentful-paint", label: "First Contentful Paint (ms)", higherIsBetter: false },
  { audit: "largest-contentful-paint", label: "Largest Contentful Paint (ms)", higherIsBetter: false },
  { audit: "total-blocking-time", label: "Total Blocking Time (ms)", higherIsBetter: false },
  { audit: "cumulative-layout-shift", label: "Cumulative Layout Shift", higherIsBetter: false },
  { audit: "speed-index", label: "Speed Index (ms)", higherIsBetter: false },
  { audit: "total-byte-weight", label: "Total byte weight (B)", higherIsBetter: false },
];

interface Mode {
  readonly id: "mobile" | "unthrottled";
  readonly label: string;
  /** Lighthouse flags beyond its defaults. */
  readonly flags: { readonly throttlingMethod?: "provided" };
}

const MODES: readonly Mode[] = [
  { id: "mobile", label: "Lighthouse's default mobile settings (simulated throttling)", flags: {} },
  { id: "unthrottled", label: "unthrottled (what the page takes on the runner)", flags: { throttlingMethod: "provided" } },
];

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

const PAGES: readonly Page[] = [
  { name: "joki-ui", root: fileURLToPath(new URL("./joki-ui/", import.meta.url)), vapor: true },
  { name: "ui-sdk", root: fileURLToPath(new URL("./ui-sdk/", import.meta.url)), vapor: false },
];

/**
 * Builds a page for production into `dir`, server-rendered as a site serves it: its server entry renders the page's
 * HTML into `#app` of the built index.html, and the client bundle hydrates it.
 */
async function buildPage(page: Page, dir: string): Promise<void> {
  const plugins = () => [...vize({ configMode: false, scanPatterns: [], vapor: page.vapor })];
  // Inside the package, where Node resolves the server bundle's imports (Vue, ui-sdk) from its node_modules.
  const serverDir = fileURLToPath(new URL(`../.tmp/lighthouse-server/${page.name}/`, import.meta.url));
  await build({
    configFile: false,
    root: page.root,
    mode: "production",
    logLevel: "silent",
    plugins: plugins(),
    build: {
      ssr: join(page.root, "entry-server.ts"),
      outDir: serverDir,
      emptyOutDir: true,
      rolldownOptions: { output: { entryFileNames: "entry-server.js" } },
    },
  });
  await build({
    configFile: false,
    root: page.root,
    mode: "production",
    logLevel: "silent",
    plugins: plugins(),
    build: { outDir: dir, emptyOutDir: true },
  });
  const server: unknown = await import(pathToFileURL(join(serverDir, "entry-server.js")).href);
  if (typeof server !== "object" || server === null || !("render" in server) || typeof server.render !== "function") {
    throw new Error(`${page.name}'s server entry has no render function.`);
  }
  const html: unknown = await server.render();
  if (typeof html !== "string") throw new Error(`${page.name}'s server entry did not render a string.`);
  const indexFile = join(dir, "index.html");
  const index = readFileSync(indexFile, "utf8");
  if (!index.includes('<div id="app"></div>')) throw new Error(`${page.name}'s index.html has no empty #app.`);
  writeFileSync(indexFile, index.replace('<div id="app"></div>', `<div id="app">${html}</div>`));
  rmSync(serverDir, { recursive: true, force: true });
}

/** Serves the files of `dir` on a free local port. */
async function serve(dir: string): Promise<Server> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://localhost").pathname;
    const file = normalize(join(dir, path === "/" ? "index.html" : path));
    if (!file.startsWith(dir)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = readFileSync(file);
      response.writeHead(200, { "content-type": CONTENT_TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return server;
}

/** A free local port, for Chromium's remote debugging, which Lighthouse drives. */
async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, "127.0.0.1", done));
  const { port } = probe.address() as AddressInfo;
  await new Promise<void>((done) => probe.close(() => done()));
  return port;
}

/** Builds both pages and writes one Lighthouse report for each to `outDir`. */
async function run(outDir: string, uiSdkFirst: boolean): Promise<void> {
  const buildDir = join(outDir, "build");
  const pages = uiSdkFirst ? [...PAGES].reverse() : PAGES;
  await Promise.all(pages.map((page) => buildPage(page, join(buildDir, page.name))));
  const port = await freePort();
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
  try {
    // One page and one mode at a time: two Lighthouse runs at once would slow each other.
    for (const page of pages) {
      const server = await serve(join(buildDir, page.name));
      try {
        const { port: serverPort } = server.address() as AddressInfo;
        const url = `http://127.0.0.1:${serverPort}/`;
        for (const mode of MODES) {
          const name = `${page.name}.${mode.id}`;
          // Gather and audit mode: Lighthouse saves what it measured (trace, network log) to `<name>.artifacts`, then
          // audits from that copy, so a surprising metric can be replayed from CI's own data.
          const artifacts = join(outDir, `${name}.artifacts`);
          const result = await lighthouse(url, {
            port,
            onlyCategories: ["performance"],
            logLevel: "error",
            gatherMode: artifacts,
            auditMode: artifacts,
            ...mode.flags,
          });
          if (!result) throw new Error(`Lighthouse returned no result for ${name}.`);
          if (result.lhr.runtimeError) throw new Error(`Lighthouse failed on ${name}: ${result.lhr.runtimeError.message}`);
          writeFileSync(join(outDir, `${name}.json`), JSON.stringify(result.lhr));
          console.log(`${name}: score ${Math.round((result.lhr.categories.performance?.score ?? 0) * 100)}`);
        }
      } finally {
        await new Promise<void>((done) => server.close(() => done()));
      }
    }
  } finally {
    await browser.close();
    rmSync(buildDir, { recursive: true, force: true });
  }
}

/** A metric's value in one report. */
function valueOf(report: Report, metric: Metric, file: string): number {
  if (report.runtimeError) throw new Error(`${file}: Lighthouse failed: ${report.runtimeError.message}`);
  let value: number | null | undefined;
  if (metric.audit === "score") {
    const score = report.categories.performance?.score;
    value = score == null ? undefined : Math.round(score * 100);
  } else {
    value = report.audits[metric.audit]?.numericValue;
  }
  if (value == null) throw new Error(`${file} has no ${metric.label}.`);
  return value;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Every report file for `page` in `mode` under `dir`, at any depth. */
function reportsOf(dir: string, page: Page["name"], mode: Mode["id"]): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(`${page}.${mode}.json`))
    .map((path) => join(dir, path));
}

/**
 * Compares the reports of one mode under `dir`, prints the table, writes it to the job summary, and returns the
 * failures: each metric on which every joki-ui run is worse than every ui-sdk run.
 */
function compareMode(dir: string, mode: Mode): string[] {
  const reports = Object.fromEntries(
    PAGES.map((page) => [
      page.name,
      reportsOf(dir, page.name, mode.id).map((file) => ({ file, report: JSON.parse(readFileSync(file, "utf8")) as Report })),
    ]),
  ) as Record<Page["name"], { file: string; report: Report }[]>;
  const runs = reports["joki-ui"].length;
  if (runs === 0 || runs !== reports["ui-sdk"].length) {
    throw new Error(
      `Found ${runs} joki-ui and ${reports["ui-sdk"].length} ui-sdk ${mode.id} reports under ${dir}; each needs the same, at least one.`,
    );
  }

  const rows = METRICS.map((metric) => {
    const values = (page: Page["name"]) => reports[page].map(({ file, report }) => valueOf(report, metric, file));
    const joki = values("joki-ui");
    const uiSdk = values("ui-sdk");
    const worse = metric.higherIsBetter
      ? Math.max(...joki) < Math.min(...uiSdk)
      : Math.min(...joki) > Math.max(...uiSdk);
    return { metric, joki, uiSdk, jokiMedian: median(joki), uiSdkMedian: median(uiSdk), worse };
  });

  const round = (value: number): number => Math.round(value * 1000) / 1000;
  const list = (values: readonly number[]) => values.map(round).join(", ");
  console.log(`Lighthouse, ${mode.label}, ${runs} runs:`);
  console.table(
    Object.fromEntries(
      rows.map((row) => [
        row.metric.label,
        {
          "joki-ui median": round(row.jokiMedian),
          "ui-sdk median": round(row.uiSdkMedian),
          "joki-ui runs": list(row.joki),
          "ui-sdk runs": list(row.uiSdk),
        },
      ]),
    ),
  );
  const failures = rows
    .filter((row) => row.worse)
    .map(
      (row) =>
        `${mode.id}, ${row.metric.label}: every joki-ui run (${list(row.joki)}) is worse than every ui-sdk run (${list(row.uiSdk)}).`,
    );

  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    appendFileSync(
      summary,
      [
        `### Lighthouse, ${mode.label}: the same docs page with joki-ui and with ui-sdk, ${runs} runs`,
        "",
        "| | joki-ui median | ui-sdk median | joki-ui runs | ui-sdk runs |",
        "| --- | ---: | ---: | --- | --- |",
        ...rows.map(
          (row) =>
            `| ${row.metric.label} | ${round(row.jokiMedian)} | ${round(row.uiSdkMedian)} | ${list(row.joki)} | ${list(row.uiSdk)} |`,
        ),
        "",
        ...(failures.length > 0 ? failures.map((failure) => `- ${failure}`) : ["No metric has every joki-ui run worse than every ui-sdk run."]),
        "",
      ].join("\n"),
    );
  }
  return failures;
}

/** Compares every mode's reports under `dir`, and sets the exit code. */
function compare(dir: string): void {
  const failures = MODES.flatMap((mode) => compareMode(dir, mode));
  if (failures.length > 0) {
    for (const failure of failures) console.error(failure);
    process.exitCode = 1;
  } else {
    console.log("No metric, in either mode, has every joki-ui run worse than every ui-sdk run.");
  }
}

const [command, dir, order] = process.argv.slice(2);
if (command === "run" && dir) {
  const outDir = resolve(dir);
  mkdirSync(outDir, { recursive: true });
  await run(outDir, order === "ui-sdk-first");
} else if (command === "compare" && dir) {
  compare(resolve(dir));
} else {
  console.error("Usage: node size/lighthouse.ts run <dir> [ui-sdk-first] | compare <dir>");
  process.exitCode = 2;
}
