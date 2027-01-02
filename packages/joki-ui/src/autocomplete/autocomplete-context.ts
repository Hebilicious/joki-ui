import type { InjectionKey, ShallowRef } from "vue";
import type { PartElements } from "../shared/context.js";
import type { ListboxOption } from "../shared/listbox-core.js";
import type { useJokiAutocomplete } from "./use-joki-autocomplete.js";

export interface AutocompleteItemData extends ListboxOption {
  readonly value: string;
  readonly keywords?: readonly string[] | undefined;
}

export type AutocompleteStatus = "idle" | "loading" | "error";

export type AutocompleteFilter<Item extends AutocompleteItemData = AutocompleteItemData> =
  | "contains"
  | "startsWith"
  | ((item: Item, query: string) => boolean)
  | false;

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type AutocompleteValueChangeReason =
  | "input-change"
  | "item-press"
  | "list-navigation"
  | "escape-key"
  | "clear-press"
  | "reset"
  | (string & {});

export interface AutocompleteValueChangeDetails {
  readonly reason: AutocompleteValueChangeReason;
  readonly event?: Event | undefined;
  readonly item?: { readonly value: string; readonly label: string } | undefined;
  cancel(): void;
  readonly canceled: boolean;
}

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type AutocompleteQueryChangeReason =
  | "input-change"
  | "item-press"
  | "accept-inline"
  | "clear-press"
  | "reset"
  | "sync"
  | (string & {});

export interface AutocompleteQueryChangeDetails {
  readonly reason: AutocompleteQueryChangeReason;
}

export interface AutocompleteSubmitDetails {
  readonly event?: Event | undefined;
}

type AutocompleteApi = ReturnType<typeof useJokiAutocomplete>;

export interface AutocompleteElements extends PartElements {
  readonly listId: string;
  readonly input: ShallowRef<HTMLInputElement | null>;
  readonly triggerEl: ShallowRef<HTMLElement | null>;
  readonly clear: ShallowRef<HTMLElement | null>;
}

export interface AutocompleteFamily {
  readonly elements: AutocompleteElements;
  readonly isOpen: () => boolean;
  readonly status: () => AutocompleteStatus;
  readonly count: () => number;
  readonly query: () => string;
  readonly visibleItems: () => readonly AutocompleteItemData[];
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly hasClearableContent: () => boolean;
  readonly dismiss: () => void;
  readonly inputBindings: AutocompleteApi["inputBindings"];
  readonly triggerBindings: AutocompleteApi["triggerBindings"];
  readonly clearBindings: AutocompleteApi["clearBindings"];
  readonly panelBindings: AutocompleteApi["panelBindings"];
  readonly listBindings: AutocompleteApi["listBindings"];
  itemBindings(index: number): ReturnType<AutocompleteApi["itemBindings"]>;
}

export const AUTOCOMPLETE: InjectionKey<AutocompleteFamily> = Symbol("joki-autocomplete");

export interface AutocompleteGroup {
  readonly labelId: string;
}

export const AUTOCOMPLETE_GROUP: InjectionKey<AutocompleteGroup> = Symbol("joki-autocomplete-group");
