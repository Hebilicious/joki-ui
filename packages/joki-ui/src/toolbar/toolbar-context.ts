import type { InjectionKey } from "vue";
import type { RovingScopeOrientation } from "../shared/roving-scope.js";

export type ToolbarOrientation = RovingScopeOrientation;

export interface ToolbarFamily {
  readonly orientation: () => ToolbarOrientation;
  readonly disabled: () => boolean;
}

export const TOOLBAR: InjectionKey<ToolbarFamily> = Symbol("joki-toolbar");
