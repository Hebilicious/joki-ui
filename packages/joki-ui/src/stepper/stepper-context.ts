import { shallowRef, type InjectionKey, type ShallowRef } from "vue";

export type StepperOrientation = "horizontal" | "vertical";
export type StepperStatus = "complete" | "current" | "upcoming";
export type StepperValueChangeReason =
  | "item-press"
  | "next-press"
  | "previous-press"
  | "item-removed"
  | "imperative";

export interface StepperChangeDetails {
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

const CONTROLLER_FAMILY = Symbol("joki-stepper-controller-family");

export interface StepperController extends StepperPublicApi {
  readonly [CONTROLLER_FAMILY]: { value: StepperFamily | null };
}

export function attachStepperController(
  controller: StepperController,
  family: StepperFamily,
): () => void {
  controller[CONTROLLER_FAMILY].value = family;
  return () => {
    if (controller[CONTROLLER_FAMILY].value === family) {
      controller[CONTROLLER_FAMILY].value = null;
    }
  };
}

export function createStepperController(): StepperController {
  const family = shallowRef<StepperFamily | null>(null);
  return {
    [CONTROLLER_FAMILY]: family,
    getValue: () => family.value?.getValue() ?? null,
    setValue: (value, options) => family.value?.setValue(value, options) ?? false,
    next: (options) => family.value?.next(options) ?? false,
    previous: (options) => family.value?.previous(options) ?? false,
    focus: () => {
      family.value?.focus();
    },
  };
}
