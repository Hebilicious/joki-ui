import type { ComputedRef, InjectionKey, Ref, ShallowRef } from "vue";
import type { JokiMenuItemOptions, useJokiMenu } from "./use-joki-menu.js";
import type { PartElements } from "../shared/context.js";

export interface MenuActionContext {
  readonly signal: AbortSignal;
}

export type MenuActionHandler = (
  value: string,
  context: MenuActionContext,
) => unknown;

export interface MenuItemState {
  readonly disabled: boolean;
  readonly pending: boolean;
  readonly error: unknown;
}

type Menu = ReturnType<typeof useJokiMenu>;

export interface MenuFamily {
  readonly elements: PartElements;
  readonly open: Ref<boolean>;
  readonly action: () => MenuActionHandler | undefined;
  readonly hasTrigger: () => boolean;
  readonly registerTrigger: () => void;
  readonly trigger: Menu["trigger"] & { readonly id: string };
  readonly panel: Menu["panel"];
  item(key: string, options: JokiMenuItemOptions): ReturnType<Menu["item"]>;
  checkboxState(value: string | undefined, defaultChecked: boolean): ShallowRef<boolean>;
  radioState(name: string | undefined, defaultValue: string | null): ShallowRef<string | null>;
}

export interface MenuRadioGroupFamily {
  readonly value: ComputedRef<string | null>;
  readonly disabled: () => boolean;
  select(value: string): void;
}

export const MENU: InjectionKey<MenuFamily> = Symbol("joki-menu");
export const MENU_RADIO_GROUP: InjectionKey<MenuRadioGroupFamily> = Symbol("joki-menu-radio-group");
