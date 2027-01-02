import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite-plus";
import { RENDER_TO_HTML_COMMAND } from "./commands.ts";
import {
  externalizeDependencies,
  renderToHtml,
  SERVER_RENDER_ENVIRONMENT,
  serverRenderEnvironment,
} from "./server-render.ts";

export const NODE_BUILTIN_SHIMS = {
  "node:assert/strict": "assert-strict",
  "node:timers/promises": "timers-promises",
  "node:util": "util",
} as const;

export interface VaporTestingOptions {
  /** Components by file name, without `.vue`, that a mount may stub. */
  readonly stubbable?: readonly string[];
}

export function vaporTesting(options: VaporTestingOptions = {}): Plugin {
  const names = new Set(options.stubbable ?? []);
  const defaultExport = /^export default ([^\n;]+);?$/m;
  const stubsModule = "@joki-ui/vapor-testing/stubs";
  return {
    name: "vapor-testing",
    enforce: "post",
    config: () => ({
      resolve: {
        alias: Object.fromEntries(
          Object.entries(NODE_BUILTIN_SHIMS).map(([builtin, shim]) => [
            builtin,
            fileURLToPath(new URL(`./shims/${shim}.ts`, import.meta.url)),
          ]),
        ),
      },
      environments: { [SERVER_RENDER_ENVIRONMENT]: serverRenderEnvironment },
      // `renderToHtml` in the page calls this command, which renders a component on the server side.
      test: { browser: { commands: { [RENDER_TO_HTML_COMMAND]: renderToHtml } } },
    }),
    configEnvironment: {
      // After Vitest's own hook, which inlines every dependency.
      order: "post",
      handler(name, config) {
        if (name === SERVER_RENDER_ENVIRONMENT) externalizeDependencies(config);
      },
    },
    transform(code, id, transformOptions) {
      // The server renderer takes the real component: a stand-in is a Vapor component, which it cannot render.
      if (transformOptions?.ssr === true) return null;
      // A Vapor compiler serves each SFC's component as `<file>.vue?…`; its style and other block requests carry a
      // `type` parameter.
      const [path = "", query = ""] = id.split("?");
      if (!path.endsWith(".vue") || new URLSearchParams(query).has("type")) return null;
      const name = basename(path, ".vue");
      if (!names.has(name)) return null;
      const match = defaultExport.exec(code);
      if (!match?.[1]) this.error(`${id} has no default export to wrap in its stand-in`);
      return code.replace(
        defaultExport,
        `import { stubbable as __stubbable } from ${JSON.stringify(stubsModule)};\nexport default __stubbable(${JSON.stringify(name)}, ${match[1]});`,
      );
    },
  };
}
