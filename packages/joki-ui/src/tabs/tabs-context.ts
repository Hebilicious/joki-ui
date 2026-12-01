import type { InjectionKey } from "vue";
import type { JokiTabs } from "./use-joki-tabs.js";

export type TabsFamily = Pick<JokiTabs, "list" | "registerTab" | "tab" | "panel">;

export const TABS: InjectionKey<TabsFamily> = Symbol("joki-tabs");
