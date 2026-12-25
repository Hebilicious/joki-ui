import type { ComputedRef, InjectionKey, ShallowRef } from "vue";

export interface NumberInputButtonBinding {
  readonly disabled: ComputedRef<boolean>;
  readonly atBound: ComputedRef<boolean>;
  readonly attrs: ComputedRef<Record<string, unknown>>;
}

export interface NumberInputContext {
  readonly syncControlId: (id: string | undefined) => void;
  readonly registerInput: (el: HTMLInputElement | null) => void;
  readonly inputAttrs: ComputedRef<Record<string, unknown>>;
  readonly useStepperButton: (options: {
    readonly direction: 1 | -1;
    readonly element: Readonly<ShallowRef<HTMLElement | null>>;
    readonly disabled: () => boolean;
    readonly as: () => string;
  }) => NumberInputButtonBinding;
}

export const NUMBER_INPUT: InjectionKey<NumberInputContext> = Symbol("joki-number-input");
