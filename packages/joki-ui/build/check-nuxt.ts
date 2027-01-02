import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { JOKI_COMPONENTS } from "../src/nuxt/components.ts";

const packageDir = fileURLToPath(new URL("../", import.meta.url));
const workspace = fileURLToPath(new URL("../../../", import.meta.url));

const showcasePage = readFileSync(join(packageDir, "consumer/nuxt/pages/index.vue"), "utf8");
const missingFromShowcase = JOKI_COMPONENTS.filter((name) => !new RegExp(`<${name}[\\s/>]`).test(showcasePage));
if (missingFromShowcase.length > 0) {
  throw new Error(
    `consumer/nuxt/pages/index.vue is missing exported component(s): ${missingFromShowcase.join(", ")}`,
  );
}

function catalogVersion(name: string): string {
  const yaml = readFileSync(join(workspace, "pnpm-workspace.yaml"), "utf8");
  const quoted = name.replace(/[/.]/g, (char) => `\\${char}`);
  const match = new RegExp(`^  "?${quoted}"?: "?([^"\\n]+)"?$`, "m").exec(yaml);
  if (!match?.[1]) throw new Error(`${name} is not in the workspace catalog`);
  return match[1];
}

function run(command: string, args: readonly string[], cwd: string, env?: NodeJS.ProcessEnv): string {
  return execFileSync(command, args, {
    cwd,
    env: env ? { ...process.env, ...env } : process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Could not allocate a free TCP port")));
        return;
      }
      const { port } = address;
      server.close((error) => {
        if (error) reject(error);
        else resolve(port);
      });
    });
  });
}

async function waitForServer(url: string, timeoutMs: number): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.text();
      lastError = new Error(`HTTP ${response.status} from ${url}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Nuxt server did not respond at ${url} within ${timeoutMs}ms: ${String(lastError)}`);
}

const project = mkdtempSync(join(tmpdir(), "joki-ui-nuxt-consumer-"));
try {
  run("pnpm", ["pack", "--pack-destination", project], packageDir);
  const tarball = readdirSync(project).find((file) => file.endsWith(".tgz"));
  if (!tarball) throw new Error("pnpm pack wrote no tarball");

  cpSync(join(packageDir, "consumer/nuxt"), project, { recursive: true });
  const vueVersion = catalogVersion("vue");
  const nuxtVersion = catalogVersion("nuxt");

  writeFileSync(
    join(project, "pnpm-workspace.yaml"),
    [
      "allowBuilds:",
      "  esbuild: true",
      "overrides:",
      `  vue: "${vueVersion}"`,
      `  "@vue/shared": "${vueVersion}"`,
      `  "@vue/runtime-dom": "${vueVersion}"`,
      `  "@vue/runtime-core": "${vueVersion}"`,
      `  "@vue/runtime-vapor": "${vueVersion}"`,
      `  "@vue/reactivity": "${vueVersion}"`,
      `  "@vue/compiler-sfc": "${vueVersion}"`,
      `  "@vue/compiler-dom": "${vueVersion}"`,
      `  "@vue/compiler-core": "${vueVersion}"`,
      `  "@vue/server-renderer": "${vueVersion}"`,
      "",
    ].join("\n"),
  );

  writeFileSync(
    join(project, "package.json"),
    JSON.stringify(
      {
        name: "joki-ui-nuxt-consumer",
        private: true,
        type: "module",
        dependencies: {
          "joki-ui": `file:./${tarball}`,
          nuxt: nuxtVersion,
          vue: vueVersion,
          xstate: catalogVersion("xstate"),
          "@xstate/vue": catalogVersion("@xstate/vue"),
        },
      },
      null,
      2,
    ),
  );

  run("pnpm", ["install"], project);

  const buildOutput = run(join(project, "node_modules/.bin/nuxt"), ["build"], project, {
    NUXT_TELEMETRY_DISABLED: "1",
  });
  if (buildOutput.includes("NUXT_B8023")) {
    throw new Error(`joki-ui/nuxt triggered jiti fallback warning NUXT_B8023:\n${buildOutput}`);
  }

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn("node", [join(project, ".output/server/index.mjs")], {
    cwd: project,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverLogs = "";
  server.stdout.on("data", (chunk: Buffer) => {
    serverLogs += chunk.toString();
  });
  server.stderr.on("data", (chunk: Buffer) => {
    serverLogs += chunk.toString();
  });

  try {
    const indexHtml = await waitForServer(`${baseUrl}/`, 15_000);
    for (const expected of [
      "joki-ui Nuxt showcase",
      'aria-haspopup="dialog"',
      'aria-haspopup="listbox"',
      'role="tablist"',
      'role="switch"',
      'role="tree"',
      'role="slider"',
      'role="grid"',
      'role="meter"',
      'role="progressbar"',
      'role="radiogroup"',
      'role="toolbar"',
      'role="separator"',
      "notes.txt",
      "Remove",
    ]) {
      if (!indexHtml.includes(expected)) {
        throw new Error(`SSR HTML of / is missing expected markup "${expected}"`);
      }
    }
    if (/<style[\s>]/i.test(indexHtml) || /rel=["']stylesheet["']/i.test(indexHtml)) {
      throw new Error("joki-ui/nuxt injected styles into SSR HTML");
    }

    const vaporHtml = await waitForServer(`${baseUrl}/vapor`, 15_000);
    if (!vaporHtml.includes("Vapor popover")) {
      throw new Error("SSR HTML of /vapor is missing auto-imported JokiPopoverTrigger");
    }
    if (/<style[\s>]/i.test(vaporHtml) || /rel=["']stylesheet["']/i.test(vaporHtml)) {
      throw new Error("joki-ui/nuxt injected styles into /vapor SSR HTML");
    }

    const browser = await chromium.launch({ headless: true });
    const warnings: string[] = [];
    const errors: string[] = [];
    try {
      const page = await browser.newPage();
      page.on("console", (message) => {
        if (message.type() === "warning") warnings.push(message.text());
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(String(error)));

      await page.goto(`${baseUrl}/`, { waitUntil: "load" });
      await page.locator('main[data-hydrated="true"]').waitFor({ timeout: 10_000 });
      await page.getByText("All changes stored", { exact: true }).waitFor({ timeout: 10_000 });
      await page.getByRole("button", { name: "Undo" }).waitFor({ timeout: 10_000 });
      await page.getByRole("button", { name: "Dismiss" }).waitFor({ timeout: 10_000 });
      await page.locator('[data-testid="popover-trigger"]').click();
      await page.locator('[data-testid="popover-content"][data-state="open"]').waitFor({ timeout: 10_000 });
      if ((await page.getAttribute('[data-testid="popover-trigger"]', "aria-expanded")) !== "true") {
        throw new Error("JokiPopoverTrigger did not become aria-expanded=true after hydration");
      }

      await page.locator('[data-testid="dialog-trigger"]').click();
      const dialogOpen = await page
        .locator('[data-testid="dialog-content"]')
        .evaluate((element) => element instanceof HTMLDialogElement && element.open);
      if (!dialogOpen) throw new Error("JokiDialog did not open after hydration");
      await page.keyboard.press("Escape");

      await page.locator('[data-testid="tab-two"]').click();
      if ((await page.getAttribute('[data-testid="tab-two"]', "aria-selected")) !== "true") {
        throw new Error("JokiTabsTab did not activate after hydration");
      }

      await page.locator('[data-testid="switch-control"]').click();
      if ((await page.getAttribute('[data-testid="switch-control"]', "aria-checked")) !== "true") {
        throw new Error("JokiSwitch did not toggle after hydration");
      }

      const styleCount = await page.evaluate(
        () => document.querySelectorAll('style, link[rel="stylesheet"]').length,
      );
      if (styleCount > 0) throw new Error(`Expected 0 style elements in Chromium, found ${styleCount}`);

      await page.goto(`${baseUrl}/vapor`, { waitUntil: "load" });
      await page.locator('main[data-hydrated="true"]').waitFor({ timeout: 10_000 });
      await page.locator('[data-testid="vapor-popover-trigger"]').click();
      await page.locator('[data-testid="vapor-popover-content"][data-state="open"]').waitFor({ timeout: 10_000 });
      await page.locator('[data-testid="vapor-switch"]').click();
      if ((await page.getAttribute('[data-testid="vapor-switch"]', "aria-checked")) !== "true") {
        throw new Error("JokiSwitch inside <script setup vapor> page did not toggle after hydration");
      }

      const hydrationWarnings = warnings.filter((text) => text.includes("Hydration"));
      if (hydrationWarnings.length > 0) {
        throw new Error(`Hydration mismatch warnings logged:\n${hydrationWarnings.join("\n")}`);
      }
      if (errors.length > 0) {
        throw new Error(`Console/page errors during Nuxt hydration:\n${errors.join("\n")}`);
      }
      if (warnings.length > 0) {
        throw new Error(`Unexpected console warnings during Nuxt hydration:\n${warnings.join("\n")}`);
      }
    } catch (error) {
      if (warnings.length > 0) console.error("Browser console warnings:\n", warnings.join("\n"));
      if (errors.length > 0) console.error("Browser console/page errors:\n", errors.join("\n"));
      throw error;
    } finally {
      await browser.close();
    }
  } catch (error) {
    if (serverLogs) console.error("Nuxt server logs:\n", serverLogs);
    throw error;
  } finally {
    server.kill("SIGTERM");
  }

  rmSync(join(project, ".nuxt"), { recursive: true, force: true });
  run(join(project, "node_modules/.bin/nuxt"), ["prepare"], project, {
    NUXT_TELEMETRY_DISABLED: "1",
    JOKI_UI_PREFIX: "Ui",
  });
  const prefixedTypes = readFileSync(join(project, ".nuxt/components.d.ts"), "utf8");
  for (const expected of ["export const UiPopover:", "export const UiDialog:", "export const UiSelect:"]) {
    if (!prefixedTypes.includes(expected)) {
      throw new Error(`Expected prefixed component type "${expected}" in .nuxt/components.d.ts`);
    }
  }
  if (prefixedTypes.includes("export const JokiPopover:") || prefixedTypes.includes("export const UiJokiPopover:")) {
    throw new Error("Default or double-prefixed JokiPopover should not be registered when prefix is Ui");
  }

  rmSync(join(project, ".nuxt"), { recursive: true, force: true });
  run(join(project, "node_modules/.bin/nuxt"), ["prepare"], project, {
    NUXT_TELEMETRY_DISABLED: "1",
    JOKI_UI_PREFIX: "",
  });
  const unprefixedTypes = readFileSync(join(project, ".nuxt/components.d.ts"), "utf8");
  for (const expected of ["export const Popover:", "export const Dialog:", "export const Select:"]) {
    if (!unprefixedTypes.includes(expected)) {
      throw new Error(`Expected unprefixed component type "${expected}" in .nuxt/components.d.ts`);
    }
  }
  if (unprefixedTypes.includes("export const JokiPopover:")) {
    throw new Error("JokiPopover should not be registered when prefix is empty");
  }

  console.log(
    `Nuxt ${nuxtVersion} + Vue ${vueVersion} consumer built, rendered all ${JOKI_COMPONENTS.length} exported parts ` +
      `(SSR plus client-mounted toast parts) without styles, hydrated VDOM and Vapor routes in Chromium with ` +
      `0 warnings/errors, and verified custom prefix (${tarball}).`,
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}
