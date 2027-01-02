import { formatComponentName, JOKI_COMPONENTS } from "../nuxt/components.js";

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

export function JokiResolver(options: JokiResolverOptions = {}): JokiComponentResolver {
  const prefix = options.prefix ?? "Joki";
  const lookup = new Map<string, JokiComponentName>();
  for (const exportName of JOKI_COMPONENTS) {
    lookup.set(formatComponentName(exportName, prefix).pascalName.toLowerCase(), exportName);
  }
  return {
    type: "component",
    resolve(name: string): JokiComponentResolveResult | undefined {
      const exportName = lookup.get(name.toLowerCase());
      return exportName === undefined ? undefined : { name: exportName, from: "joki-ui" };
    },
  };
}
