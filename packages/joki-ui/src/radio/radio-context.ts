import type { InjectionKey } from "vue";
import type { JokiRadioGroup } from "./use-joki-radio-group.js";

export interface JokiRadioItemContext {
  readonly value: string;
  readonly checked: () => boolean;
  readonly disabled: () => boolean;
  readonly indicator: () => {
    readonly "data-state": "checked" | "unchecked";
    readonly "data-disabled": "" | undefined;
    readonly "data-readonly": "" | undefined;
    readonly "data-required": "" | undefined;
  };
}

export const RADIO_GROUP: InjectionKey<JokiRadioGroup> = Symbol("joki-radio-group");
export const RADIO_ITEM: InjectionKey<JokiRadioItemContext> = Symbol("joki-radio-item");
