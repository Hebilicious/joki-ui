import type { ComputedRef, InjectionKey } from "vue";

export interface SwitchContext {
  readonly checked: ComputedRef<boolean>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly thumb: ComputedRef<Record<string, string | undefined>>;
}

export const SWITCH: InjectionKey<SwitchContext> = Symbol("joki-switch");
