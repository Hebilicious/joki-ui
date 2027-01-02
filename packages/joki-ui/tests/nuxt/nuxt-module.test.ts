import type { Component, Nuxt } from "@nuxt/schema";
import { describe, expect, it } from "vitest";
import jokiUiModule, { type ModuleOptions } from "../../src/nuxt/index.ts";
import { JOKI_COMPONENTS, JokiResolver } from "../../src/resolver/index.ts";

function createStubNuxt(options: { jokiUi?: ModuleOptions; initialComponents?: Component[] } = {}) {
  const components: Component[] = [...(options.initialComponents ?? [])];
  const listeners: Array<(list: Component[]) => void> = [];
  const stub = {
    options: {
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
  it("replaces the leading Joki prefix with default, config, empty, and inline precedence", async () => {
    const defaultStub = createStubNuxt();
    expect(await jokiUiModule.getOptions?.({}, defaultStub.nuxt)).toEqual({ prefix: "Joki" });
    jokiUiModule({}, defaultStub.nuxt);
    defaultStub.extendComponents();
    expect(defaultStub.nuxt.options.vue.vapor).toBe(true);
    expect(defaultStub.components.find((component) => component.export === "JokiPopover")).toMatchObject({
      pascalName: "JokiPopover",
      kebabName: "joki-popover",
    });

    const configStub = createStubNuxt({ jokiUi: { prefix: "ui-" } });
    expect(await jokiUiModule.getOptions?.({}, configStub.nuxt)).toEqual({ prefix: "ui-" });
    expect(await jokiUiModule.getOptions?.({ prefix: "Custom" }, configStub.nuxt)).toEqual({ prefix: "Custom" });

    jokiUiModule({}, configStub.nuxt);
    configStub.extendComponents();
    expect(configStub.components.find((component) => component.export === "JokiPopover")).toMatchObject({
      pascalName: "UiPopover",
      kebabName: "ui-popover",
    });
    expect(configStub.components.some((component) => component.pascalName === "UiJokiPopover")).toBe(false);

    const emptyStub = createStubNuxt({ jokiUi: { prefix: "" } });
    jokiUiModule({}, emptyStub.nuxt);
    emptyStub.extendComponents();
    expect(emptyStub.components.find((component) => component.export === "JokiPopover")).toMatchObject({
      pascalName: "Popover",
      kebabName: "popover",
    });

    const inlineStub = createStubNuxt({ jokiUi: { prefix: "App" } });
    jokiUiModule({ prefix: "Custom" }, inlineStub.nuxt);
    inlineStub.extendComponents();
    expect(inlineStub.components.find((component) => component.export === "JokiPopover")).toMatchObject({
      pascalName: "CustomPopover",
      kebabName: "custom-popover",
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
    expect(stub.components.some((component) => component.pascalName === "IgnoredPopover")).toBe(false);
  });
});

describe("joki-ui/resolver", () => {
  it("resolves Joki*, custom-prefixed, and unprefixed component names consistently with JOKI_COMPONENTS", () => {
    expect(JOKI_COMPONENTS).toContain("JokiPopover");

    const defaultResolver = JokiResolver();
    expect(defaultResolver.type).toBe("component");
    expect(defaultResolver.resolve("JokiPopover")).toEqual({ name: "JokiPopover", from: "joki-ui" });
    expect(defaultResolver.resolve("Popover")).toBeUndefined();

    const uiResolver = JokiResolver({ prefix: "Ui" });
    expect(uiResolver.resolve("UiPopover")).toEqual({ name: "JokiPopover", from: "joki-ui" });
    expect(uiResolver.resolve("UiDialogTrigger")).toEqual({ name: "JokiDialogTrigger", from: "joki-ui" });
    expect(uiResolver.resolve("JokiPopover")).toBeUndefined();
    expect(uiResolver.resolve("UiJokiPopover")).toBeUndefined();

    const hyphenResolver = JokiResolver({ prefix: "ui-" });
    expect(hyphenResolver.resolve("UiPopover")).toEqual({ name: "JokiPopover", from: "joki-ui" });

    const acronymResolver = JokiResolver({ prefix: "UI" });
    expect(acronymResolver.resolve("UIPopover")).toEqual({ name: "JokiPopover", from: "joki-ui" });
    expect(acronymResolver.resolve("UiPopover")).toEqual({ name: "JokiPopover", from: "joki-ui" });
    expect(acronymResolver.resolve("UIDialogTrigger")).toEqual({ name: "JokiDialogTrigger", from: "joki-ui" });
    expect(acronymResolver.resolve("UiDialogTrigger")).toEqual({ name: "JokiDialogTrigger", from: "joki-ui" });
    expect(acronymResolver.resolve("JokiPopover")).toBeUndefined();

    const bareResolver = JokiResolver({ prefix: "" });
    expect(bareResolver.resolve("Popover")).toEqual({ name: "JokiPopover", from: "joki-ui" });
    expect(bareResolver.resolve("OtpInput")).toEqual({ name: "JokiOtpInput", from: "joki-ui" });
    expect(bareResolver.resolve("JokiPopover")).toBeUndefined();
  });
});
