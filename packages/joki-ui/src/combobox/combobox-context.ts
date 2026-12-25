import type { InjectionKey, ShallowRef } from "vue";
import type { ListboxOption } from "../shared/listbox-core.js";
import type { useJokiCombobox } from "./use-joki-combobox.js";

export interface JokiComboboxItem<Value = unknown> extends ListboxOption {
  readonly value: Value;
}

export type ComboboxStatus = "idle" | "loading" | "error";

export type ComboboxAutoHighlight = boolean | "always" | "selected";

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

export function comboboxValueKey<Value>(
  value: Value,
  itemToValue?: (value: Value) => string,
): string {
  if (itemToValue !== undefined) return itemToValue(value);
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object" && value !== null) {
    if ("id" in value && (typeof value.id === "string" || typeof value.id === "number")) {
      return String(value.id);
    }
    if ("value" in value && (typeof value.value === "string" || typeof value.value === "number")) {
      return String(value.value);
    }
  }
  return String(value);
}

type ComboboxApi = ReturnType<typeof useJokiCombobox>;

export interface ComboboxElements {
  readonly inputId: string;
  readonly panelId: string;
  readonly listId: string;
  readonly input: ShallowRef<HTMLInputElement | null>;
  readonly trigger: ShallowRef<HTMLElement | null>;
  readonly clear: ShallowRef<HTMLElement | null>;
  readonly panel: ShallowRef<HTMLElement | null>;
}

export interface ComboboxFamily {
  readonly elements: ComboboxElements;
  readonly isOpen: () => boolean;
  readonly status: () => ComboboxStatus;
  readonly count: () => number;
  readonly query: () => string;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly hasClearableContent: () => boolean;
  readonly dismiss: () => void;
  readonly bindScrollLoadMore: (element: HTMLElement | null) => () => void;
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
