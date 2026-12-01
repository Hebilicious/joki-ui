import { createVaporSSRApp } from "@vue/runtime-vapor";
import { commands } from "vite-plus/test/browser";
import { nextTick } from "vue";
import { RENDER_TO_HTML_COMMAND } from "./commands.ts";
import { trackUnmount } from "./render.ts";
import { asVaporComponent, type Renderable } from "./vapor-component.ts";

/* BOUNDARY: The props a test passes are the rendered component's own props, which the component validates. */
type Props = Readonly<Record<string, unknown>>;

/**
 * Renders a single-file component to HTML with Vue's server renderer, in the Vitest process. `file` is relative to the
 * test file, as an import is.
 */
export async function renderToHtml(file: string, props: Props = {}): Promise<string> {
  // SAFETY: `vaporTesting` registers this command with the server, as `renderToHtml` in `server-render.ts`.
  const command = (commands as unknown as Record<string, (file: string, props: Props) => Promise<string>>)[
    RENDER_TO_HTML_COMMAND
  ];
  if (command === undefined) throw new Error("renderToHtml needs the vaporTesting plugin in the Vitest configuration");
  return command(file, props);
}

export interface HydrateOptions {
  /** The server-rendered HTML, usually from `renderToHtml`. */
  readonly html: string;
  /** The props of the client app; the same props the server rendered with, unless the test means them to differ. */
  readonly props?: Props;
  /** Changes the server HTML in the page before hydration, as an inline script in a page's head does. */
  readonly beforeHydrate?: (container: HTMLElement) => void | Promise<void>;
}

export class HydrationMismatchError extends Error {
  override name = "HydrationMismatchError";
  constructor(readonly mismatches: readonly string[]) {
    super(`Hydration logged ${mismatches.length} mismatch warning(s):\n${mismatches.join("\n\n")}`);
  }
}

/**
 * Mounts server HTML in the page, lets the test change it, then hydrates it with `createVaporSSRApp`. It rejects with
 * a `HydrationMismatchError` when Vue logs a hydration mismatch.
 */
export async function hydrate(component: Renderable, options: HydrateOptions) {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = options.html;
  const app = createVaporSSRApp(asVaporComponent(component), { ...options.props });
  let mounted = false;
  const unmount = trackUnmount(() => {
    if (mounted) app.unmount();
    container.remove();
  });
  await options.beforeHydrate?.(container);

  const mismatches: string[] = [];
  const isMismatch = (message: string): boolean => message.startsWith("Hydration");
  // Vue gives a warning to the app's handler when it comes from inside a component, and to `console.warn` otherwise.
  app.config.warnHandler = (message) => {
    if (isMismatch(message)) mismatches.push(message);
    else console.warn(`[Vue warn]: ${message}`);
  };
  const consoleWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    const message = args.map(String).join(" ");
    if (message.startsWith("[Vue warn]: ") && isMismatch(message.slice("[Vue warn]: ".length))) {
      mismatches.push(message.slice("[Vue warn]: ".length));
    } else consoleWarn(...args);
  };
  try {
    // A Vapor app hydrates synchronously in `mount`, with the effects that its mount queues.
    app.mount(container);
    mounted = true;
  } finally {
    console.warn = consoleWarn;
  }
  await nextTick();
  if (mismatches.length > 0) throw new HydrationMismatchError(mismatches);
  return { container, app, unmount };
}

export type HydrateResult = Awaited<ReturnType<typeof hydrate>>;
