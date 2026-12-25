import type { InjectionKey, ShallowRef } from "vue";
import type { PartElements } from "../shared/context.js";
import type { ListboxOption } from "../shared/listbox-core.js";
import type { useJokiAutocomplete } from "./use-joki-autocomplete.js";

export interface JokiAutocompleteItemData extends ListboxOption {
  readonly value: string;
  readonly keywords?: readonly string[];
}

export type AutocompleteStatus = "idle" | "loading" | "error";

export type AutocompleteFilter<Item extends JokiAutocompleteItemData = JokiAutocompleteItemData> =
  | "contains"
  | "startsWith"
  | ((item: Item, query: string) => boolean)
  | false;

export type AutocompleteValueChangeReason =
  | "input-change"
  | "item-press"
  | "list-navigation"
  | "escape-key"
  | "clear-press"
  | "reset"
  | "imperative";

export interface AutocompleteValueChangeDetails {
  readonly reason: AutocompleteValueChangeReason;
  readonly event?: Event | undefined;
  readonly item?: { readonly value: string; readonly label: string } | undefined;
  cancel(): void;
  readonly canceled: boolean;
}

export type AutocompleteQueryChangeReason =
  | "input-change"
  | "item-press"
  | "accept-inline"
  | "clear-press"
  | "reset"
  | "sync"
  | "imperative";

export interface AutocompleteQueryChangeDetails {
  readonly reason: AutocompleteQueryChangeReason;
}

export type AutocompleteOpenChangeReason =
  | "trigger-press"
  | "trigger-focus"
  | "input-change"
  | "input-commit"
  | "item-press"
  | "outside-press"
  | "escape-key"
  | "focus-out"
  | "clear-press"
  | "reset"
  | "imperative";

export interface AutocompleteOpenChangeDetails {
  readonly reason: AutocompleteOpenChangeReason;
  readonly event?: Event | undefined;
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
  readonly visibleItems: () => readonly JokiAutocompleteItemData[];
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly hasClearableContent: () => boolean;
  readonly dismiss: (reason?: AutocompleteOpenChangeReason, event?: Event) => void;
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
