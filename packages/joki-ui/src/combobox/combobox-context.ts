import type { InjectionKey, ShallowRef } from "vue";
import type { PartElements } from "../shared/context.js";
import type { ListboxOption } from "../shared/listbox-core.js";
import type { useJokiCombobox } from "./use-joki-combobox.js";

export type ComboboxValue = string | number;

export interface JokiComboboxItem<Value extends ComboboxValue = ComboboxValue> extends ListboxOption {
  readonly value: Value;
}

export type ComboboxStatus = "idle" | "loading" | "error";

export type ComboboxQueryChangeReason =
  | "input-change"
  | "item-press"
  | "clear-press"
  | "escape-key"
  | "dismiss"
  | "reset"
  | "sync";

export interface ComboboxQueryChangeDetails {
  readonly reason: ComboboxQueryChangeReason;
}

type ComboboxApi = ReturnType<typeof useJokiCombobox>;

export interface ComboboxElements extends PartElements {
  readonly listId: string;
  readonly input: ShallowRef<HTMLInputElement | null>;
  readonly triggerEl: ShallowRef<HTMLElement | null>;
  readonly clear: ShallowRef<HTMLElement | null>;
}

export interface ComboboxFamily {
  readonly elements: ComboboxElements;
  readonly isOpen: () => boolean;
  readonly status: () => ComboboxStatus;
  readonly count: () => number;
  readonly query: () => string;
  readonly disabled: () => boolean;
  readonly hasClearableContent: () => boolean;
  readonly dismiss: () => void;
  readonly inputBindings: ComboboxApi["inputBindings"];
  readonly triggerBindings: ComboboxApi["triggerBindings"];
  readonly clearBindings: ComboboxApi["clearBindings"];
  readonly panelBindings: ComboboxApi["panelBindings"];
  readonly listBindings: ComboboxApi["listBindings"];
  optionBindings(index: number): ReturnType<ComboboxApi["optionBindings"]>;
}

export const COMBOBOX: InjectionKey<ComboboxFamily> = Symbol("joki-combobox");

export interface ComboboxGroup {
  readonly labelId: string;
}

export const COMBOBOX_GROUP: InjectionKey<ComboboxGroup> = Symbol("joki-combobox-group");
