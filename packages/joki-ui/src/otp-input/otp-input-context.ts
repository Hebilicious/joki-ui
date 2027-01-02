import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type { OtpInputDataState, OtpInputSlotData } from "./otp-input-model.js";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type OtpInputValueChangeReason =
  | "input-change"
  | "paste"
  | "undo"
  | "redo"
  | "reset"
  | "restore"
  | "imperative"
  | (string & {});

export type OtpInputMode = "numeric" | "text" | "decimal" | "tel" | "none";

export type OtpInputTextAlign = "start" | "center" | "end";

export interface OtpInputChangeOptions {
  readonly reason?: OtpInputValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface OtpInputValueChangeDetails {
  readonly reason: OtpInputValueChangeReason;
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface OtpInputCompleteDetails {
  readonly reason: OtpInputValueChangeReason;
  readonly event?: Event | undefined;
}

export interface OtpInputState {
  readonly value: string;
  readonly slots: readonly OtpInputSlotData[];
  readonly focused: boolean;
  readonly complete: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
}

export interface OtpInputSlotState extends OtpInputSlotData {
  readonly displayChar: string | null;
  readonly index: number;
  readonly filled: boolean;
  readonly focused: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface OtpInputPublicApi {
  readonly getValue: () => string;
  readonly setValue: (value: string, options?: OtpInputChangeOptions) => boolean;
  readonly clear: (options?: OtpInputChangeOptions) => boolean;
  readonly focus: () => void;
}

export interface OtpInputStateAttrs {
  readonly "data-state": OtpInputDataState;
  readonly "data-focused": "" | undefined;
  readonly "data-filled": "" | undefined;
  readonly "data-disabled": "" | undefined;
  readonly "data-readonly": "" | undefined;
  readonly "data-required": "" | undefined;
  readonly "data-invalid": "" | undefined;
  readonly "data-valid": "" | undefined;
}

export interface OtpInputFamily {
  readonly state: () => OtpInputState;
  readonly stateAttrs: () => OtpInputStateAttrs;
  readonly slotState: (index: number) => OtpInputSlotState & { readonly masked: boolean };
  readonly disabled: () => boolean;
  readonly registerSlot: (element: HTMLElement, getIndex: () => number) => () => void;
}

export const OTP_INPUT: InjectionKey<OtpInputFamily> = Symbol("joki-otp-input");

declare const OTP_INPUT_CONTROLLER_BRAND: unique symbol;

export interface OtpInputController extends OtpInputPublicApi {
  readonly [OTP_INPUT_CONTROLLER_BRAND]: true;
}

const otpInputControllers = new WeakMap<OtpInputController, ShallowRef<OtpInputPublicApi | null>>();

export function attachOtpInputController(
  controller: OtpInputController,
  api: OtpInputPublicApi,
): () => void {
  const slot = otpInputControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createOtpInputController(): OtpInputController {
  const api = shallowRef<OtpInputPublicApi | null>(null);
  const raw: OtpInputPublicApi = {
    getValue: () => api.value?.getValue() ?? "",
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    clear: (options) => api.value?.clear(options) ?? false,
    focus: () => api.value?.focus(),
  };
  const controller = markRaw(raw) as OtpInputController;
  otpInputControllers.set(controller, api);
  return controller;
}

export function createOtpValueChangeDetails(
  reason: OtpInputValueChangeReason,
  event?: Event,
): OtpInputValueChangeDetails {
  let canceled = false;
  return {
    reason,
    event,
    get canceled() {
      return canceled;
    },
    cancel() {
      canceled = true;
    },
  };
}
