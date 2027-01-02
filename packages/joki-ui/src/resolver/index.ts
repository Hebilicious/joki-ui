import { JOKI_COMPONENTS } from "../nuxt/components.js";

export { JOKI_COMPONENTS };

export type JokiComponentName = (typeof JOKI_COMPONENTS)[number];

export interface JokiResolverOptions {
  /** Replaces the leading `Joki` prefix on auto-imported component names. Defaults to `"Joki"`. */
  readonly prefix?: string | undefined;
}

export interface JokiComponentResolveResult {
  readonly name: JokiComponentName;
  readonly from: "joki-ui";
}

export interface JokiComponentResolver {
  readonly type: "component";
  readonly resolve: (name: string) => JokiComponentResolveResult | undefined;
}

export interface FormattedComponentName {
  readonly pascalName: string;
  readonly kebabName: string;
}

export function formatComponentName(exportName: string, prefix = "Joki"): FormattedComponentName {
  const baseName = exportName.startsWith("Joki") ? exportName.slice(4) : exportName;
  const words = `${prefix}${baseName}`
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .split(/[^A-Za-z0-9]+/)
    .filter((part) => part.length > 0);
  const pascalName = words.map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`).join("");
  const kebabName = words.map((part) => part.toLowerCase()).join("-");
  return { pascalName, kebabName };
}

export function JokiResolver(options: JokiResolverOptions = {}): JokiComponentResolver {
  const prefix = options.prefix ?? "Joki";
  const lookup = new Map<string, JokiComponentName>();
  for (const exportName of JOKI_COMPONENTS) {
    lookup.set(formatComponentName(exportName, prefix).pascalName, exportName);
  }
  return {
    type: "component",
    resolve(name: string): JokiComponentResolveResult | undefined {
      const exportName = lookup.get(name);
      return exportName === undefined ? undefined : { name: exportName, from: "joki-ui" };
    },
  };
}
