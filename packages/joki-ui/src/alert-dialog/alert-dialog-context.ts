import type { InjectionKey } from "vue";
import type { DialogFamily } from "../dialog/dialog-context.js";

export const ALERT_DIALOG: InjectionKey<DialogFamily> = Symbol("joki-alert-dialog");
