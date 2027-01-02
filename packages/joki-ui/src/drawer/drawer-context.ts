import type { InjectionKey, Ref } from "vue";
import type { Side } from "../shared/placement.js";

export type DrawerSide = Side;

export interface DrawerFamily {
  readonly open: Ref<boolean>;
  readonly side: () => DrawerSide;
  readonly dismissible: () => boolean;
}

export const DRAWER: InjectionKey<DrawerFamily> = Symbol("joki-drawer");
