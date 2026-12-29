import type { Component, Nuxt } from "@nuxt/schema";
import { describe, expect, it } from "vitest";
import * as jokiUi from "../../src/index.ts";
import jokiUiModule, { JOKI_COMPONENTS, type ModuleOptions } from "../../src/nuxt/index.ts";

interface StubNuxt {
  readonly nuxt: Nuxt;
  readonly components: Component[];
  readonly extendComponents: () => void;
}

function createStubNuxt(options: { jokiUi?: ModuleOptions; initialComponents?: Component[] } = {}): StubNuxt {
  const components: Component[] = [...(options.initialComponents ?? [])];
  const listeners: Array<(list: Component[]) => void> = [];
  const nuxtOptions = {
    css: [] as string[],
    vue: { vapor: false },
    _requiredModules: {} as Record<string, boolean>,
    ...(options.jokiUi !== undefined ? { jokiUi: options.jokiUi } : {}),
  };
  const nuxt = {
    options: nuxtOptions,
    hook(name: string, callback: (list: Component[]) => void) {
      if (name === "components:extend") listeners.push(callback);
    },
  } as unknown as Nuxt;

  return {
    nuxt,
    components,
    extendComponents() {
      for (const listener of listeners) listener(components);
    },
  };
}

const exportedJokiComponents = Object.keys(jokiUi)
  .filter((name) => name.startsWith("Joki"))
  .sort();

describe("joki-ui/nuxt module", () => {
  it("exposes metadata and resolves default, config, and inline options", async () => {
    const meta = await jokiUiModule.getMeta?.();
    expect(meta).toEqual({
      name: "joki-ui",
      configKey: "jokiUi",
      compatibility: { nuxt: "^4.0.0 || ^5.0.0-0" },
    });

    const { nuxt } = createStubNuxt({ jokiUi: { prefix: "App" } });
    expect(await jokiUiModule.getOptions?.({}, createStubNuxt().nuxt)).toEqual({ prefix: "" });
    expect(await jokiUiModule.getOptions?.({}, nuxt)).toEqual({ prefix: "App" });
    expect(await jokiUiModule.getOptions?.({ prefix: "Ui" }, nuxt)).toEqual({ prefix: "Ui" });
  });

  it("registers every Joki* export from joki-ui, enables vue.vapor, and adds no styles", () => {
    const stub = createStubNuxt();
    jokiUiModule({}, stub.nuxt);
    stub.extendComponents();

    expect(stub.nuxt.options.vue.vapor).toBe(true);
    expect(stub.nuxt.options.css).toEqual([]);
    expect([...JOKI_COMPONENTS]).toEqual(exportedJokiComponents);
    expect(stub.components).toHaveLength(exportedJokiComponents.length);

    const registeredExports = stub.components.map((component) => component.export).sort();
    expect(registeredExports).toEqual(exportedJokiComponents);

    const popover = stub.components.find((component) => component.export === "JokiPopover");
    expect(popover).toMatchObject({
      export: "JokiPopover",
      filePath: "joki-ui",
      pascalName: "JokiPopover",
      kebabName: "joki-popover",
      chunkName: "components/joki-popover",
      priority: -1,
    });
  });

  it("applies custom prefix from nuxt.options.jokiUi and inline options", () => {
    const configStub = createStubNuxt({ jokiUi: { prefix: "ui-" } });
    jokiUiModule({}, configStub.nuxt);
    configStub.extendComponents();

    const configPopover = configStub.components.find((component) => component.export === "JokiPopover");
    expect(configPopover).toMatchObject({
      export: "JokiPopover",
      pascalName: "UiJokiPopover",
      kebabName: "ui-joki-popover",
      chunkName: "components/ui-joki-popover",
    });

    const inlineStub = createStubNuxt({ jokiUi: { prefix: "App" } });
    jokiUiModule({ prefix: "Custom" }, inlineStub.nuxt);
    inlineStub.extendComponents();

    const inlinePopover = inlineStub.components.find((component) => component.export === "JokiPopover");
    expect(inlinePopover).toMatchObject({
      export: "JokiPopover",
      pascalName: "CustomJokiPopover",
      kebabName: "custom-joki-popover",
    });
  });

  it("deduplicates repeated module setup and yields to higher-priority app components", () => {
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

    expect(jokiUiModule({}, stub.nuxt)).toBeUndefined();
    expect(jokiUiModule({}, stub.nuxt)).toBe(false);
    stub.extendComponents();

    const buttons = stub.components.filter((component) => component.pascalName === "JokiButton");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.filePath).toBe("/app/components/JokiButton.vue");
  });
});
