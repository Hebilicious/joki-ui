import type { InjectionKey, Ref, ShallowRef } from "vue";
import type { useJokiCollapsible } from "./use-joki-collapsible.js";

type Collapsible = ReturnType<typeof useJokiCollapsible>;

export interface CollapsibleFamily {
  readonly open: Ref<boolean>;
  /** The panel part's element, which the family measures for `--joki-panel-height`. */
  readonly panelElement: ShallowRef<HTMLElement | null>;
  readonly trigger: Collapsible["trigger"];
  readonly panel: Collapsible["panel"];
}

export const COLLAPSIBLE: InjectionKey<CollapsibleFamily> = Symbol("joki-collapsible");
