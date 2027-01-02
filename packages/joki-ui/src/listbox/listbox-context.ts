import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";

export type ListboxValue<Multiple extends boolean = boolean> =
  boolean extends Multiple
    ? string | string[] | null
    : Multiple extends true
      ? string[]
      : string | null;

export type ListboxModelInput<Multiple extends boolean = boolean> =
  boolean extends Multiple
    ? string | readonly string[] | null
    : Multiple extends true
      ? readonly string[]
      : string | null;

export type ListboxOrientation = "vertical" | "horizontal";

export type ListboxActivation = "automatic" | "manual";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type ListboxValueChangeReason = "item-press" | "list-navigation" | "reset" | "imperative" | (string & {});

export interface ListboxValueChangeDetails {
  readonly reason: ListboxValueChangeReason;
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface RegisteredListboxOption {
  readonly key: string;
  readonly value: () => string;
  readonly label: () => string | undefined;
  readonly disabled: () => boolean;
  readonly el: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface ListboxFamily {
  readonly disabled: () => boolean;
  readonly isSelected: (value: string) => boolean;
  readonly isHighlighted: (value: string) => boolean;
  readonly registerOption: (entry: RegisteredListboxOption) => void;
  readonly optionAttrs: (entry: RegisteredListboxOption) => Record<string, unknown>;
}

export interface ListboxGroupContext {
  readonly labelId: string;
}

export interface ListboxOptionContext {
  readonly selected: () => boolean;
  readonly disabled: () => boolean;
}

export interface ListboxPublicApi {
  readonly focus: () => void;
  readonly clear: () => boolean;
  readonly selectAll: () => boolean;
}

export const LISTBOX: InjectionKey<ListboxFamily> = Symbol("joki-listbox");
export const LISTBOX_GROUP: InjectionKey<ListboxGroupContext> = Symbol("joki-listbox-group");
export const LISTBOX_OPTION: InjectionKey<ListboxOptionContext> = Symbol("joki-listbox-option");

declare const LISTBOX_CONTROLLER_BRAND: unique symbol;

export interface ListboxController extends ListboxPublicApi {
  readonly [LISTBOX_CONTROLLER_BRAND]: true;
}

const listboxControllers = new WeakMap<ListboxController, ShallowRef<ListboxPublicApi | null>>();

export function attachListboxController(
  controller: ListboxController,
  api: ListboxPublicApi,
): () => void {
  const slot = listboxControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createListboxController(): ListboxController {
  const api = shallowRef<ListboxPublicApi | null>(null);
  const raw: ListboxPublicApi = {
    focus: () => api.value?.focus(),
    clear: () => api.value?.clear() ?? false,
    selectAll: () => api.value?.selectAll() ?? false,
  };
  const controller = markRaw(raw) as ListboxController;
  listboxControllers.set(controller, api);
  return controller;
}
