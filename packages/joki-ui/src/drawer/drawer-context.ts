import type { InjectionKey, Ref } from "vue";
import type { Side } from "../shared/placement.js";

export type JokiDrawerSide = Side;

export interface DrawerFamily {
  readonly open: Ref<boolean>;
  readonly side: () => JokiDrawerSide;
  readonly dismissible: () => boolean;
}

export const DRAWER: InjectionKey<DrawerFamily> = Symbol("joki-drawer");
