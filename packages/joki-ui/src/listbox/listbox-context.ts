import type { InjectionKey, ShallowRef } from "vue";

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

export const LISTBOX: InjectionKey<ListboxFamily> = Symbol("joki-listbox");
export const LISTBOX_GROUP: InjectionKey<ListboxGroupContext> = Symbol("joki-listbox-group");
export const LISTBOX_OPTION: InjectionKey<ListboxOptionContext> = Symbol("joki-listbox-option");
