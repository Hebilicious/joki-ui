import type { ComputedRef, InjectionKey, ShallowRef } from "vue";
import type { FieldContext } from "../field/field-context.js";
import type { CheckedState, ToggleCommitResult } from "../shared/toggle-control.js";

export interface CheckboxContext {
  readonly checked: ComputedRef<CheckedState>;
  readonly indeterminate: ComputedRef<boolean>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly dataAttrs: ComputedRef<Record<string, string | undefined>>;
}

export interface RegisteredCheckbox {
  readonly value: () => string;
  readonly disabled: () => boolean;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface CheckboxGroupContext {
  readonly value: ComputedRef<readonly string[]>;
  readonly initial: ComputedRef<readonly string[]>;
  readonly name: ComputedRef<string | undefined>;
  readonly form: ComputedRef<string | undefined>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly parentChecked: ComputedRef<CheckedState>;
  readonly initialParentChecked: ComputedRef<CheckedState>;
  readonly childIds: ComputedRef<string | undefined>;
  readonly resetCount: ComputedRef<number>;
  readonly isChecked: (value: string) => boolean;
  readonly allEnabledChecked: () => boolean;
  readonly setChild: (value: string, checked: boolean) => ToggleCommitResult<CheckedState>;
  readonly setAll: (checked: boolean) => ToggleCommitResult<CheckedState>;
  readonly register: (entry: RegisteredCheckbox) => () => void;
}

export const CHECKBOX: InjectionKey<CheckboxContext> = Symbol("joki-checkbox");
export const CHECKBOX_GROUP: InjectionKey<CheckboxGroupContext> = Symbol("joki-checkbox-group");
export const CHECKBOX_GROUP_FIELD: InjectionKey<FieldContext | null> = Symbol("joki-checkbox-group-field");
