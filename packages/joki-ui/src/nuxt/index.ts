import type { Component, ModuleMeta, Nuxt, NuxtModule } from "@nuxt/schema";
import { JOKI_COMPONENTS, type JokiComponentName } from "./components.js";

export { JOKI_COMPONENTS, type JokiComponentName };

export interface ModuleOptions {
  /** Prepended to every auto-imported component name. Empty by default because exports already start with `Joki`. */
  prefix?: string;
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
    nuxt: "^4.0.0 || ^5.0.0-0",
  },
};

const COMPONENT_PRIORITY = -1;

function splitWords(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .split(/[^A-Za-z0-9]+/)
    .filter((part) => part.length > 0);
}

function toPascalCase(value: string): string {
  return splitWords(value)
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join("");
}

function toKebabCase(value: string): string {
  return splitWords(value)
    .map((part) => part.toLowerCase())
    .join("-");
}

function resolveModuleOptions(inlineOptions?: Partial<ModuleOptions>, nuxt?: Nuxt): Required<ModuleOptions> {
  const configOptions = nuxt?.options.jokiUi;
  return {
    prefix: inlineOptions?.prefix ?? configOptions?.prefix ?? "",
  };
}

function toComponentRegistration(exportName: JokiComponentName, prefix: string): Component {
  const fullName = `${prefix}${exportName}`;
  const pascalName = toPascalCase(fullName);
  const kebabName = toKebabCase(fullName);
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
