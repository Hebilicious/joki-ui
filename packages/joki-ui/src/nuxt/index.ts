import type { Component, ModuleMeta, Nuxt, NuxtModule } from "@nuxt/schema";
import { formatComponentName } from "../resolver/index.js";
import { JOKI_COMPONENTS } from "./components.js";

export interface ModuleOptions {
  /** Replaces the leading `Joki` prefix on auto-imported component names. Defaults to `"Joki"`. */
  prefix?: string | undefined;
}

declare module "@nuxt/schema" {
  interface NuxtConfig {
    jokiUi?: ModuleOptions;
  }
  interface NuxtOptions {
    jokiUi?: ModuleOptions;
  }
}

const MODULE_META: ModuleMeta = {
  name: "joki-ui",
  configKey: "jokiUi",
  compatibility: {
    nuxt: "^4.6.0 || ^5.0.0-0",
  },
};

const COMPONENT_PRIORITY = -1;

function resolveModuleOptions(inlineOptions?: Partial<ModuleOptions>, nuxt?: Nuxt): { readonly prefix: string } {
  const configOptions = nuxt?.options.jokiUi;
  return {
    prefix: inlineOptions?.prefix ?? configOptions?.prefix ?? "Joki",
  };
}

function toComponentRegistration(exportName: string, prefix: string): Component {
  const { pascalName, kebabName } = formatComponentName(exportName, prefix);
  return {
    export: exportName,
    filePath: "joki-ui",
    shortPath: "joki-ui",
    pascalName,
    kebabName,
    chunkName: `components/${kebabName}`,
    global: false,
    prefetch: false,
    preload: false,
    mode: "all",
    priority: COMPONENT_PRIORITY,
    meta: {},
  };
}

const jokiUiModule: NuxtModule<ModuleOptions> = Object.assign(
  function setupJokiUi(inlineOptions: ModuleOptions, nuxt: Nuxt) {
    const requiredModules = nuxt.options._requiredModules;
    if (requiredModules["joki-ui"]) return false;
    requiredModules["joki-ui"] = true;

    const { prefix } = resolveModuleOptions(inlineOptions, nuxt);
    nuxt.options.vue.vapor = true;

    const registrations = JOKI_COMPONENTS.map((exportName) => toComponentRegistration(exportName, prefix));
    nuxt.hook("components:extend", (components) => {
      for (const component of registrations) {
        const existingIndex = components.findIndex(
          (existing) =>
            (existing.pascalName === component.pascalName || existing.kebabName === component.kebabName) &&
            existing.mode === component.mode,
        );
        if (existingIndex !== -1) {
          const existingPriority = components[existingIndex]?.priority ?? 0;
          if ((component.priority ?? 0) < existingPriority) continue;
          components.splice(existingIndex, 1, component);
        } else {
          components.push(component);
        }
      }
    });
  },
  {
    getMeta: () => Promise.resolve(MODULE_META),
    getOptions: (inlineOptions?: Partial<ModuleOptions>, nuxt?: Nuxt) =>
      Promise.resolve(resolveModuleOptions(inlineOptions, nuxt)),
  },
);

export default jokiUiModule;
