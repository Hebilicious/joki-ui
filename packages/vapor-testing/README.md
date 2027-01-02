# Vapor testing

Renders Vue 3.6 Vapor components in the real browser page Vitest Browser Mode runs, and queries them with
`@testing-library/dom`. Each mount is a `createVaporApp`, the way Vue's own Vapor runtime tests mount components.

It depends on Vue and its Vapor runtime, Vite, Vitest with its Playwright provider, Testing Library, and
`@vitejs/plugin-vue`, and on nothing from the application, so another project can take it as it is.

## Setup

```ts
// vitest.config.ts
import vue from "@vitejs/plugin-vue";
import { vaporTesting } from "@joki-ui/vapor-testing/vite";

export default defineConfig({
  plugins: [vue({ features: { vapor: true } }), vaporTesting({ stubbable: ["InteractiveMap"] })],
  test: {
    setupFiles: ["@joki-ui/vapor-testing/setup"],
    browser: { enabled: true, provider: playwright(), instances: [{ browser: "chromium" }] },
  },
});
```

`vaporTesting` aliases `node:assert/strict`, `node:timers/promises` and `node:util` to page shims. It also compiles
each component named in `stubbable` into a stand-in, which renders the real component unless a mount stubs it. The
`NODE_BUILTIN_SHIMS` is that alias map, for a configuration that sets its aliases itself. The
setup file gives the page Node's `setImmediate` queue, answers Vue's devtools wait, and unmounts every component after
each test.

## Rendering

```ts
const view = render(Greeting, { props: { name: "Ada" }, global: { provide: { tone: "warm" }, stubs: { Map: true } } });
await fireEvent.click(screen.getByRole("button"));
view.emitted("greet"); // [["Ada"]]
await view.rerender({ name: "Grace" });
```

`fireEvent` waits for Vue's next flush after each event. `compose.ts` builds test surfaces without a single-file
component: `withProps`, `withModel`, `withSetup`, `harness`, `inScope`, `inFrame`, `inOrder`, `afterMount` and `markup`.

## Hydration

A site may render a component to HTML on the server and hydrate it in the page, and an inline script may change that
HTML before hydration, for example to open a `<dialog>` or fill an input. A test shows the component adopting that DOM:

```ts
const props = { label: "Search the site" };
const html = await renderToHtml("./fixtures/SearchDialog.vue", props);
const { container, unmount } = await hydrate(SearchDialog, {
  html,
  props,
  beforeHydrate(container) {
    container.querySelector("dialog")!.showModal();
  },
});
```

`renderToHtml(file, props)` renders a single-file component with Vue's `renderToString`, in the Vitest process. `file`
is relative to the test file. Vite compiles the component for the server in an environment of its own,
`vaporTestingSsr`, that leaves Vue to Node, so the HTML is what a site's prerender writes. A server render takes the
real component, never a `stubbable` stand-in.

`hydrate(component, { html, props, beforeHydrate })` puts `html` in a new container in the page, runs `beforeHydrate`
on it, then mounts `createVaporSSRApp(component, props)` on the container. It rejects with a `HydrationMismatchError`,
whose `mismatches` lists Vue's warnings, when Vue logs a hydration mismatch, so a test that awaits it fails. `cleanup`
unmounts the app and removes the container after each test.

Both need the `vaporTesting` plugin, which adds the server environment and the browser command that `renderToHtml`
calls.

## Tests

`moon run vapor-testing:test` runs the library's own tests in Chromium; `moon run vapor-testing:typecheck` checks its
types.
