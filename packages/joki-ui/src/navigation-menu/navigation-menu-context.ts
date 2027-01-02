import type { InjectionKey } from "vue";
import type { useJokiNavigationMenu } from "./use-joki-navigation-menu.js";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type NavigationMenuValueChangeReason =
  | "trigger-hover"
  | "trigger-press"
  | "escape-key"
  | "outside-press"
  | "focus-out"
  | "link-press"
  | "find-in-page"
  | "parent-close"
  | "imperative"
  | (string & {});

export type NavigationMenuOpener = "hover" | "pointer" | "keyboard" | "touch" | "imperative";

export interface NavigationMenuValueChangeDetails {
  readonly reason: NavigationMenuValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export type NavigationMenuFamily = ReturnType<typeof useJokiNavigationMenu>;

export interface NavigationMenuItemFamily {
  readonly menuId: string;
  readonly value: () => string;
}

export const NAVIGATION_MENU: InjectionKey<NavigationMenuFamily> = Symbol("joki-navigation-menu");

export const NAVIGATION_MENU_ITEM: InjectionKey<NavigationMenuItemFamily> = Symbol("joki-navigation-menu-item");
