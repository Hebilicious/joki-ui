import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRunnableDevEnvironment, isRunnableDevEnvironment, type EnvironmentOptions } from "vite-plus";
import type { BrowserCommand } from "vite-plus/test/node";

/* Runs in the Vitest process, not in the page. A Vite environment of its own compiles each single-file component for
   the server, as a site's prerender does, so the HTML is what Vue's server renderer writes for that component. */

/** The Vite environment that renders components on the server side. */
export const SERVER_RENDER_ENVIRONMENT = "vaporTestingSsr";

/**
 * Vitest inlines every module in its own server environments, Vue's CommonJS build included, so the server renderer
 * runs in an environment of its own, which leaves Vue and its other dependencies to Node.
 */
export const serverRenderEnvironment: EnvironmentOptions = {
  consumer: "server",
  dev: { createEnvironment: (name, config) => createRunnableDevEnvironment(name, config) },
};

/** Undoes what Vitest's `configEnvironment` hook sets on every environment that the page does not consume. */
export function externalizeDependencies(config: EnvironmentOptions): void {
  config.resolve = { ...config.resolve, noExternal: [], external: [] };
}

/* BOUNDARY: The props a test passes are the rendered component's own props, which the component validates. */
export type ServerProps = Readonly<Record<string, unknown>>;

/* BOUNDARY: Reads modules that Vite loads at run time, whose shape this code checks before it uses them. */
export const renderToHtml: BrowserCommand<[file: string, props: ServerProps]> = async (context, file, props) => {
  if (context.testPath === undefined) throw new Error("renderToHtml runs only from a test file");
  const environment = context.project.vite.environments[SERVER_RENDER_ENVIRONMENT];
  if (environment === undefined || !isRunnableDevEnvironment(environment)) {
    throw new Error("renderToHtml needs the vaporTesting plugin in the Vitest configuration");
  }
  const path = resolve(dirname(context.testPath), file);
  const [component, entry] = await Promise.all([
    environment.runner.import(path),
    environment.runner.import(fileURLToPath(new URL("./server-entry.ts", import.meta.url))),
  ]);
  if (!("default" in component)) throw new Error(`${file} has no default export to render`);
  const renderComponent: unknown = entry.renderComponent;
  if (typeof renderComponent !== "function") throw new Error("The server entry of vapor-testing did not load");
  const html: unknown = await renderComponent(component.default, props);
  if (typeof html !== "string") throw new Error("Vue's server renderer did not return a string");
  return html;
};
