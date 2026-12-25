/**
 * DOM helpers for JokiField and JokiFieldSet.
 *
 * Adapted in part from Vercel's ui-sdk (@ui-sdk/core, Apache-2.0):
 * https://github.com/vercel-labs/ui (commit c4d98a8)
 * - fieldset disabled ancestor watching (`watchFieldsets`)
 * - form control discovery, labelability, activation and validity inspection
 * - first-invalid-control focus claiming on form submission
 * - script value write interception (`watchValue`)
 */
import type { ValidityKey } from "./field-context.js";

export const VALIDITY_KEYS: readonly ValidityKey[] = [
  "valueMissing",
  "typeMismatch",
  "patternMismatch",
  "tooLong",
  "tooShort",
  "rangeUnderflow",
  "rangeOverflow",
  "stepMismatch",
  "badInput",
  "customError",
];

export interface FieldValidity {
  readonly valid: boolean;
  readonly flags: Partial<Record<ValidityKey, boolean>>;
  readonly message: string;
}

export const VALID_STATE: FieldValidity = { valid: true, flags: {}, message: "" };

const fieldRoots = new WeakSet<HTMLElement>();

export function holdFieldRoot(el: HTMLElement): () => void {
  fieldRoots.add(el);
  return () => {
    fieldRoots.delete(el);
  };
}

export function fieldOf(el: HTMLElement): HTMLElement | null {
  for (let node: HTMLElement | null = el; node !== null; node = node.parentElement) {
    if (fieldRoots.has(node)) return node;
  }
  return null;
}

interface ValidatingElement extends HTMLElement {
  readonly willValidate: boolean;
  readonly validity: ValidityState;
  readonly validationMessage: string;
  readonly form?: HTMLFormElement | null;
  readonly type?: string;
}

function isFormAssociated(el: Element): el is ValidatingElement {
  const ctor = el.constructor as { formAssociated?: boolean } | undefined;
  return Boolean(ctor?.formAssociated) && "validity" in el;
}

export function isValidatingControl(el: Element): el is ValidatingElement {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement ||
    isFormAssociated(el)
  );
}

function validatesFor(el: ValidatingElement): HTMLElement | null {
  const group = el.type === "radio" ? el.parentElement?.closest<HTMLElement>('[role="radiogroup"]') : null;
  return (group ? fieldOf(group) : null) ?? fieldOf(el);
}

export function controlsIn(root: HTMLElement): ValidatingElement[] {
  const result: ValidatingElement[] = [];
  for (const el of root.querySelectorAll("*")) {
    if (isValidatingControl(el) && el.type !== "hidden" && validatesFor(el) === root) {
      result.push(el);
    }
  }
  return result;
}

export function isRequiredControl(el: Element): boolean {
  return el.hasAttribute("required") || el.getAttribute("aria-required") === "true";
}

export function readControlsValidity(controls: readonly ValidatingElement[]): FieldValidity {
  for (const el of controls) {
    if (!el.willValidate || el.validity.valid) continue;
    const flags: Partial<Record<ValidityKey, boolean>> = {};
    for (const key of VALIDITY_KEYS) {
      if (el.validity[key]) flags[key] = true;
    }
    return { valid: false, flags, message: el.validationMessage };
  }
  return VALID_STATE;
}

export function validityEquals(a: FieldValidity, b: FieldValidity): boolean {
  if (a.valid !== b.valid || a.message !== b.message) return false;
  return VALIDITY_KEYS.every((key) => Boolean(a.flags[key]) === Boolean(b.flags[key]));
}

const CONTROL_SELECTOR = [
  'input:not([type="hidden"]):not([aria-hidden="true"])',
  'select:not([aria-hidden="true"])',
  'textarea:not([aria-hidden="true"])',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radiogroup"]',
  '[role="radio"]',
  '[role="combobox"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="textbox"]',
  '[role="listbox"]',
].join(",");

export function findControl(root: HTMLElement): HTMLElement | null {
  for (const el of root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)) {
    if (fieldOf(el) === root) return el;
  }
  return null;
}

export function isLabelable(el: HTMLElement): boolean {
  return (
    el instanceof HTMLButtonElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLMeterElement ||
    el instanceof HTMLOutputElement ||
    el instanceof HTMLProgressElement ||
    isFormAssociated(el)
  );
}

function isDisabledElement(el: HTMLElement): boolean {
  return el.matches(":disabled") || el.getAttribute("aria-disabled") === "true";
}

export function activateControl(control: HTMLElement, event?: Event): void {
  const role = control.getAttribute("role");
  const checkable =
    role === "checkbox" ||
    role === "switch" ||
    role === "radio" ||
    (control instanceof HTMLInputElement && (control.type === "checkbox" || control.type === "radio"));
  const plainButton =
    ((control instanceof HTMLButtonElement && !role) || role === "button") && !control.hasAttribute("aria-expanded");
  if (checkable || plainButton || role === "radiogroup") {
    if (checkable && !isDisabledElement(control)) control.focus();
    control.click();
  } else if (role === "group") {
    (
      control.querySelector<HTMLElement>("input:not([type='hidden'])") ?? control.querySelector<HTMLElement>('[tabindex="0"]')
    )?.focus();
  } else {
    control.focus();
  }
  event?.preventDefault();
}

export function unfocusableControl(label: HTMLLabelElement): HTMLElement | undefined {
  const control = label.control;
  return control instanceof HTMLElement && control.tabIndex < 0 && !control.hasAttribute("tabindex")
    ? control
    : undefined;
}

export function pressesInside(event: Event, el: HTMLElement, control: HTMLElement | null): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (control?.contains(target) && !(control.contains(el) && el.contains(target))) return true;
  const inner = target.closest("a[href], button, input, select, textarea");
  return inner !== null && inner !== el && el.contains(inner);
}

/** Watches ancestor `<fieldset>` elements' `disabled` state, excluding elements inside a fieldset's first `<legend>`. */
export function watchFieldsets(el: HTMLElement, onChange: (disabled: boolean) => void): () => void {
  let disabled: boolean | undefined;
  let observer: MutationObserver | undefined;
  let active = true;

  const check = () => {
    let lastFieldset: HTMLFieldSetElement | null = null;
    let now = false;
    for (let node = el.parentElement; node !== null; node = node.parentElement) {
      if (node instanceof HTMLFieldSetElement) {
        lastFieldset = node;
        if (!now && node.disabled) {
          const legend = node.querySelector(":scope > legend");
          if (!legend?.contains(el)) now = true;
        }
      }
    }
    if (lastFieldset !== null && typeof MutationObserver !== "undefined") {
      observer ??= new MutationObserver(check);
      observer.disconnect();
      for (let node = el.parentElement; node !== null; node = node.parentElement) {
        observer.observe(node, { childList: true, attributeFilter: ["disabled"] });
        if (node === lastFieldset) break;
      }
    } else {
      observer?.disconnect();
    }
    if (now !== disabled) {
      disabled = now;
      onChange(now);
    }
  };

  if (el.isConnected) {
    check();
  } else {
    queueMicrotask(() => {
      if (active) check();
    });
  }

  return () => {
    active = false;
    observer?.disconnect();
  };
}

export function registerElementId(el: HTMLElement, register: (id: string) => () => void): () => void {
  let currentId = el.id;
  let unregister = currentId ? register(currentId) : () => {};
  if (typeof MutationObserver === "undefined") return () => unregister();
  const observer = new MutationObserver(() => {
    if (el.id === currentId) return;
    currentId = el.id;
    unregister();
    unregister = currentId ? register(currentId) : () => {};
  });
  observer.observe(el, { attributeFilter: ["id"] });
  return () => {
    observer.disconnect();
    unregister();
  };
}

const focusingOwners = new WeakSet<EventTarget>();

export function claimInvalidFocus(el: HTMLElement, form: HTMLFormElement | null): void {
  const owner: EventTarget = form ?? el.ownerDocument;
  if (focusingOwners.has(owner)) return;
  focusingOwners.add(owner);
  setTimeout(() => focusingOwners.delete(owner));
  el.focus();
}

export function invalidFocusClaimed(el: HTMLElement, form: HTMLFormElement | null): boolean {
  return focusingOwners.has(form ?? el.ownerDocument);
}

type ValueControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isValueControl(el: HTMLElement): el is ValueControl {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

const valueWatchers = new WeakMap<HTMLElement, Set<() => void>>();
const valueRestores = new WeakMap<HTMLElement, () => void>();

/** Calls `onWrite` when script writes to a native control's `.value` property directly. */
export function watchControlValue(el: HTMLElement, onWrite: () => void): () => void {
  if (!isValueControl(el)) return () => {};
  let listeners = valueWatchers.get(el);
  if (!listeners) {
    listeners = new Set();
    valueWatchers.set(el, listeners);
    const own = Object.getOwnPropertyDescriptor(el, "value");
    const base = own ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value");
    if (base?.get && base.set) {
      const setter = base.set;
      const getter = base.get;
      const wrapper: PropertyDescriptor = {
        configurable: true,
        enumerable: base.enumerable ?? true,
        get() {
          return getter.call(el);
        },
        set(next: string) {
          setter.call(el, next);
          valueWatchers.get(el)?.forEach((listener) => listener());
        },
      };
      Object.defineProperty(el, "value", wrapper);
      valueRestores.set(el, () => {
        if (Object.getOwnPropertyDescriptor(el, "value")?.set === wrapper.set) {
          if (own) Object.defineProperty(el, "value", own);
          else Reflect.deleteProperty(el, "value");
        }
      });
    }
  }
  listeners.add(onWrite);
  return () => {
    const current = valueWatchers.get(el);
    if (!current) return;
    current.delete(onWrite);
    if (current.size === 0) {
      valueWatchers.delete(el);
      valueRestores.get(el)?.();
      valueRestores.delete(el);
    }
  };
}
