import type { InjectionKey } from "vue";
import type { JokiToggleGroup } from "./use-joki-toggle-group.js";

export type ToggleGroupOrientation = "horizontal" | "vertical";

export const TOGGLE_GROUP: InjectionKey<JokiToggleGroup> = Symbol("joki-toggle-group");
