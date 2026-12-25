import type { ComputedRef, InjectionKey } from "vue";
import type { ToggleDataState } from "../shared/toggle-control.js";

export interface SwitchContext {
  readonly checked: ComputedRef<boolean>;
  readonly state: ComputedRef<ToggleDataState>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly thumb: ComputedRef<Record<string, string | undefined>>;
}

export const SWITCH: InjectionKey<SwitchContext> = Symbol("joki-switch");
