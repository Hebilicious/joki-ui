import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";

export type StepperOrientation = "horizontal" | "vertical";
export type StepperStatus = "complete" | "current" | "upcoming";
/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type StepperValueChangeReason =
  | "item-press"
  | "next-press"
  | "previous-press"
  | "item-removed"
  | "imperative"
  | (string & {});

export interface StepperValueChangeDetails {
  readonly reason: StepperValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface StepperChangeOptions {
  readonly reason?: StepperValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface StepperState {
  readonly value: string | null;
  readonly orientation: StepperOrientation;
  readonly hasNext: boolean;
  readonly hasPrevious: boolean;
}

export interface StepperStepState {
  readonly status: StepperStatus;
  readonly disabled: boolean;
  readonly orientation: StepperOrientation;
}

export interface StepperPublicApi {
  readonly getValue: () => string | null;
  readonly setValue: (value: string, options?: StepperChangeOptions) => boolean;
  readonly next: (options?: StepperChangeOptions) => boolean;
  readonly previous: (options?: StepperChangeOptions) => boolean;
  readonly focus: () => void;
}

export interface RegisteredStepperItem {
  readonly value: string;
  readonly disabled: () => boolean;
  readonly completed: () => boolean;
  readonly element: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface StepperFamily extends StepperPublicApi {
  readonly id: string;
  readonly mounted: () => boolean;
  readonly orientation: () => StepperOrientation;
  readonly current: () => string | null;
  readonly hasNext: () => boolean;
  readonly hasPrevious: () => boolean;
  readonly statusOf: (value: string) => StepperStatus;
  readonly isReachable: (value: string) => boolean;
  readonly isTabStop: (value: string) => boolean;
  readonly hasTitle: (value: string) => boolean;
  readonly hasDescription: (value: string) => boolean;
  readonly triggerId: (value: string) => string;
  readonly titleId: (value: string) => string;
  readonly descriptionId: (value: string) => string;
  readonly panelId: (value: string) => string;
  readonly registerItem: (item: RegisteredStepperItem) => void;
  readonly registerTrigger: (value: string, element: Readonly<ShallowRef<HTMLElement | null>>) => void;
  readonly registerTitle: (value: string) => void;
  readonly registerDescription: (value: string) => void;
  readonly onTriggerFocus: (value: string) => void;
  readonly onTriggerFocusout: (event: FocusEvent) => void;
  readonly onTriggerKeydown: (event: KeyboardEvent, el: HTMLElement | null) => void;
  readonly pressTrigger: (value: string, el: HTMLElement | null, event: Event) => void;
  readonly pressPrevious: (event: Event) => void;
  readonly pressNext: (event: Event) => void;
}

export interface StepperItemContext {
  readonly value: string;
  readonly status: () => StepperStatus;
  readonly disabled: () => boolean;
  readonly orientation: () => StepperOrientation;
  readonly triggerId: string;
  readonly titleId: string;
  readonly descriptionId: string;
}

export const STEPPER: InjectionKey<StepperFamily> = Symbol("joki-stepper");
export const STEPPER_ITEM: InjectionKey<StepperItemContext> = Symbol("joki-stepper-item");

declare const STEPPER_CONTROLLER_BRAND: unique symbol;

export interface StepperController extends StepperPublicApi {
  readonly [STEPPER_CONTROLLER_BRAND]: true;
}

const stepperControllers = new WeakMap<StepperController, ShallowRef<StepperPublicApi | null>>();

export function attachStepperController(
  controller: StepperController,
  api: StepperPublicApi,
): () => void {
  const slot = stepperControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createStepperController(): StepperController {
  const api = shallowRef<StepperPublicApi | null>(null);
  const raw: StepperPublicApi = {
    getValue: () => api.value?.getValue() ?? null,
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    next: (options) => api.value?.next(options) ?? false,
    previous: (options) => api.value?.previous(options) ?? false,
    focus: () => api.value?.focus(),
  };
  const controller = markRaw(raw) as StepperController;
  stepperControllers.set(controller, api);
  return controller;
}
