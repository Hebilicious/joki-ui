import type { InjectionKey } from "vue";
import type { useJokiNavigationMenu } from "./use-joki-navigation-menu.js";

export type NavigationMenuFamily = ReturnType<typeof useJokiNavigationMenu>;

export interface NavigationMenuItemFamily {
  readonly menuId: string;
  readonly value: () => string;
}

export const NAVIGATION_MENU: InjectionKey<NavigationMenuFamily> = Symbol("joki-navigation-menu");

export const NAVIGATION_MENU_ITEM: InjectionKey<NavigationMenuItemFamily> = Symbol("joki-navigation-menu-item");
