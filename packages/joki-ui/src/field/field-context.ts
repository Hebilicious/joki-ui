import { inject, type InjectionKey } from "vue";

export type ValidityKey =
  | "valueMissing"
  | "typeMismatch"
  | "patternMismatch"
  | "tooLong"
  | "tooShort"
  | "rangeUnderflow"
  | "rangeOverflow"
  | "stepMismatch"
  | "badInput"
  | "customError";

export interface FieldState {
  readonly disabled: boolean;
  readonly required: boolean;
  readonly focused: boolean;
  readonly invalid: boolean;
  readonly valid: boolean;
}

export interface FieldDataAttrs {
  readonly "data-disabled": "" | undefined;
  readonly "data-required": "" | undefined;
  readonly "data-focused": "" | undefined;
  readonly "data-invalid": "" | undefined;
  readonly "data-valid": "" | undefined;
}

export interface FieldControlAttrsOptions {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
}

export interface FieldControlAttrs extends FieldDataAttrs {
  readonly id: string;
  readonly name: string | undefined;
  readonly disabled: true | undefined;
  readonly "aria-labelledby": string | undefined;
  readonly "aria-describedby": string | undefined;
  readonly "aria-invalid": "true" | undefined;
}

export interface FieldControlBinding {
  /** Deterministic control id (`joki-field-control-<id>`) matching `JokiFieldLabel`'s `for` from SSR on. */
  readonly id: string;
  readonly name: () => string | undefined;
  readonly disabled: () => boolean;
  readonly invalid: () => boolean;
  readonly valid: () => boolean;
  readonly required: () => boolean;
  readonly focused: () => boolean;
  attrs(options?: FieldControlAttrsOptions): FieldControlAttrs;
  register(element: HTMLElement | null): void;
  checkValidity(): void;
}

export interface FieldContext {
  readonly controlId: string;
  readonly name: () => string | undefined;
  readonly disabled: () => boolean;
  readonly invalid: () => boolean;
  readonly valid: () => boolean;
  readonly required: () => boolean;
  readonly focused: () => boolean;
  readonly state: () => FieldState;
  readonly dataAttrs: () => FieldDataAttrs;
  readonly describedBy: () => string | undefined;
  readonly labelFor: () => string | undefined;
  readonly validityMessage: () => string;
  readonly control: () => HTMLElement | null;
  activate(event?: Event): void;
  isErrorShown(match: boolean | ValidityKey | undefined): boolean;
  controlAttrs(options?: FieldControlAttrsOptions): FieldControlAttrs;
  registerControl(element: HTMLElement | null): void;
  registerId(list: "labels" | "descriptions" | "errors", id: string): () => void;
  registerErrorEntry(match: () => boolean | ValidityKey | undefined): () => void;
  checkValidity(): void;
}

export interface FieldDescribedContext {
  readonly dataAttrs: () => Partial<FieldDataAttrs>;
  registerDescription(id: string): () => void;
}

export interface FieldSetContext {
  readonly disabled: () => boolean;
  readonly dataAttrs: () => { readonly "data-disabled": "" | undefined };
  registerLegend(id: string): () => void;
}

export const FIELD: InjectionKey<FieldContext> = Symbol("joki-field");
export const FIELD_DESCRIBED: InjectionKey<FieldDescribedContext> = Symbol("joki-field-described");
export const FIELD_SET: InjectionKey<FieldSetContext> = Symbol("joki-field-set");
export const IN_FIELD_LEGEND: InjectionKey<boolean> = Symbol("joki-field-in-legend");

/**
 * Connects a form control (`JokiFieldControl`, `JokiSelect`, or a custom form control) to an enclosing `JokiField`.
 * Returns `null` when used outside a `JokiField`.
 */
export function useFieldControl(): FieldControlBinding | null {
  const field = inject(FIELD, null);
  if (field === null) return null;
  return {
    id: field.controlId,
    name: field.name,
    disabled: field.disabled,
    invalid: field.invalid,
    valid: field.valid,
    required: field.required,
    focused: field.focused,
    attrs: (options) => field.controlAttrs(options),
    register: (element) => field.registerControl(element),
    checkValidity: () => field.checkValidity(),
  };
}
