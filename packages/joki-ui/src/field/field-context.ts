import {
  computed,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  watch,
  type ComputedRef,
  type InjectionKey,
  type Ref,
  type ShallowRef,
  type WatchSource,
} from "vue";
import { registerElementId } from "./field-dom.js";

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

const asNonEmptyString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

export function bindFieldControl(
  field: FieldControlBinding | null,
  element: Readonly<ShallowRef<HTMLElement | null>>,
  base: () => Record<string, unknown>,
  attrs: Record<string, unknown>,
  validitySources: readonly WatchSource<unknown>[],
): ComputedRef<Record<string, unknown>> {
  if (field !== null) {
    onMounted(() => {
      field.register(element.value);
    });
    onBeforeUnmount(() => {
      field.register(null);
    });
    if (validitySources.length > 0) {
      watch(
        validitySources,
        () => {
          field.checkValidity();
        },
        { flush: "post" },
      );
    }
  }

  return computed(() => {
    const controlAttrs = base();
    if (field === null) return mergeProps(controlAttrs, attrs);
    const {
      disabled: _disabled,
      name: _name,
      "data-disabled": _fieldDisabled,
      "data-required": _fieldRequired,
      ...restField
    } = field.attrs({
      id: asNonEmptyString(attrs.id),
      ariaLabel: asNonEmptyString(attrs["aria-label"]),
      ariaLabelledBy: asNonEmptyString(attrs["aria-labelledby"]),
      ariaDescribedBy: asNonEmptyString(attrs["aria-describedby"]),
    });
    const merged = mergeProps(restField, controlAttrs, attrs);
    if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
    return merged;
  });
}

export function bindFieldPartId(
  id: Readonly<Ref<string | undefined>>,
  element: Readonly<ShallowRef<HTMLElement | null>>,
  register: (id: string) => () => void,
): void {
  let unregister: (() => void) | undefined;
  let registeredId: string | undefined;

  const sync = (next: string | undefined) => {
    if (next === registeredId) return;
    unregister?.();
    unregister = next ? register(next) : undefined;
    registeredId = next;
  };

  sync(id.value);
  watch(id, sync);

  let stopObserver: (() => void) | undefined;
  onMounted(() => {
    if (element.value === null) return;
    stopObserver = registerElementId(element.value, (domId) => {
      sync(domId);
      return () => {
        if (registeredId === domId) sync(undefined);
      };
    });
  });

  onBeforeUnmount(() => {
    stopObserver?.();
    unregister?.();
  });
}
