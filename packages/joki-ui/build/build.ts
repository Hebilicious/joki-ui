/**
 * Builds the npm package into dist/: the components compiled for the browser (dist/client, Vapor) and for the server
 * (dist/server, Vue's server renderer), one file per source module so that an app keeps only what it imports, and a
 * `.d.ts` for every export (dist/types). `joki-ui/early` (src/early) is a second entry, built the same way. Vue,
 * XState and their packages stay external: they are peer dependencies, so an app keeps one copy of each.
 */
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { build } from "vite-plus";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const external = ["vue", /^@vue\//, "xstate", /^@xstate\//, "effect", /^effect\//, "@effect/atom-vue"];

rmSync(dist, { recursive: true, force: true });

for (const target of ["client", "server"] as const) {
  await build({
    configFile: false,
    root,
    mode: "production",
    logLevel: "warn",
    plugins: [vue({ features: { vapor: true } })],
    build: {
      outDir: `${dist}${target}`,
      emptyOutDir: true,
      // The server build compiles each component for Vue's server renderer, so an app renders it to HTML and the
      // client build hydrates it.
      ssr: target === "server",
      minify: false,
      lib: {
        entry:
          target === "client"
            ? {
                index: "src/index.ts",
                "color/index": "src/color/index.ts",
                "early/index": "src/early/index.ts",
                "effect/index": "src/effect/index.ts",
                "nuxt/index": "src/nuxt/index.ts",
                "resolver/index": "src/resolver/index.ts",
                "token/index": "src/token/index.ts",
              }
            : {
                index: "src/index.ts",
                "color/index": "src/color/index.ts",
                "effect/index": "src/effect/index.ts",
                "token/index": "src/token/index.ts",
              },
        formats: ["es"],
      },
      rolldownOptions: {
        external,
        // One file per source module, and `"sideEffects": false` in package.json: an app's bundler then keeps only
        // the modules of the components it imports, and drops the rest of the library.
        output: { preserveModules: true, preserveModulesRoot: "src", entryFileNames: "[name].js" },
      },
    },
  });
}

execFileSync(
  fileURLToPath(new URL("../node_modules/.bin/vize", import.meta.url)),
  ["check", "--tsrs-path", "node_modules/.bin/tsrs", "--tsconfig", "tsconfig.build.json", "--declaration", "--declaration-dir", "dist/types", "src"],
  { cwd: root, stdio: "inherit" },
);
