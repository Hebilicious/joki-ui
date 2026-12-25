import type { InjectionKey } from "vue";
import type { JokiMeterContext } from "./use-joki-meter.js";

export const METER: InjectionKey<JokiMeterContext> = Symbol("joki-meter");
