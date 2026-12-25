import type { InjectionKey } from "vue";
import type { JokiProgressContext } from "./use-joki-progress.js";

export const PROGRESS: InjectionKey<JokiProgressContext> = Symbol("joki-progress");
