import type { Component, Nuxt } from "@nuxt/schema";
import { describe, expect, it } from "vitest";
import jokiUiModule, { type ModuleOptions } from "../../src/nuxt/index.ts";

interface StubNuxt {
  readonly nuxt: Nuxt;
  readonly components: Component[];
  readonly extendComponents: () => void;
}

function createStubNuxt(options: { jokiUi?: ModuleOptions; initialComponents?: Component[] } = {}): StubNuxt {
  const components: Component[] = [...(options.initialComponents ?? [])];
  const listeners: Array<(list: Component[]) => void> = [];
  const stub = {
    options: {
      css: [] as string[],
      vue: { vapor: false },
      _requiredModules: {} as Record<string, boolean>,
      ...(options.jokiUi !== undefined ? { jokiUi: options.jokiUi } : {}),
    },
    hook(name: string, callback: (list: Component[]) => void) {
      if (name === "components:extend") listeners.push(callback);
    },
  };
  // SAFETY: `jokiUiModule` reads only `options.jokiUi`, `options.vue`, `options._requiredModules`, and `hook("components:extend")`.
  const nuxt = stub as unknown as Nuxt;

  return {
    nuxt,
    components,
    extendComponents() {
      for (const listener of listeners) listener(components);
    },
  };
}

describe("joki-ui/nuxt module", () => {
  it("applies default, config, and inline prefix precedence with normalized names", async () => {
    const defaultStub = createStubNuxt();
    expect(await jokiUiModule.getOptions?.({}, defaultStub.nuxt)).toEqual({ prefix: "" });

    const configStub = createStubNuxt({ jokiUi: { prefix: "ui-" } });
    expect(await jokiUiModule.getOptions?.({}, configStub.nuxt)).toEqual({ prefix: "ui-" });
    expect(await jokiUiModule.getOptions?.({ prefix: "Custom" }, configStub.nuxt)).toEqual({ prefix: "Custom" });

    jokiUiModule({}, configStub.nuxt);
    configStub.extendComponents();
    expect(configStub.components.find((component) => component.export === "JokiPopover")).toMatchObject({
      pascalName: "UiJokiPopover",
      kebabName: "ui-joki-popover",
    });

    const inlineStub = createStubNuxt({ jokiUi: { prefix: "App" } });
    jokiUiModule({ prefix: "Custom" }, inlineStub.nuxt);
    inlineStub.extendComponents();
    expect(inlineStub.components.find((component) => component.export === "JokiPopover")).toMatchObject({
      pascalName: "CustomJokiPopover",
      kebabName: "custom-joki-popover",
    });
  });

  it("deduplicates repeated setup and yields to higher-priority app components", () => {
    const appComponent: Component = {
      export: "default",
      filePath: "/app/components/JokiButton.vue",
      shortPath: "components/JokiButton.vue",
      pascalName: "JokiButton",
      kebabName: "joki-button",
      chunkName: "components/joki-button",
      global: false,
      prefetch: false,
      preload: false,
      mode: "all",
      priority: 0,
      meta: {},
    };
    const stub = createStubNuxt({ initialComponents: [appComponent] });

    jokiUiModule({}, stub.nuxt);
    jokiUiModule({ prefix: "Ignored" }, stub.nuxt);
    stub.extendComponents();

    const buttons = stub.components.filter((component) => component.pascalName === "JokiButton");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.filePath).toBe("/app/components/JokiButton.vue");
    expect(stub.components.some((component) => component.pascalName === "IgnoredJokiPopover")).toBe(false);
  });
});
