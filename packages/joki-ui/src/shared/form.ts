// Shared browser form helpers used by field, radio, and toggle controls: labelability, ancestor fieldset
// disabled observation, implicit Enter form submission, form reset handling, and native input/change dispatch.
//
// The design follows ui-sdk's form foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/forms/form.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { nextTick } from "vue";
import { createActor, setup, types } from "xstate";

export const HIDDEN_INPUT_STYLE =
  "position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;opacity:0;pointer-events:none";

const BLOCKS_IMPLICIT_SUBMISSION = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "date",
  "month",
  "week",
  "time",
  "datetime-local",
  "number",
]);

export function isFormAssociated(el: Element): boolean {
  const ctor = el.constructor as { formAssociated?: boolean } | undefined;
  return Boolean(ctor?.formAssociated) && "validity" in el;
}

export function isLabelable(el: Element | null): boolean {
  if (el === null) return false;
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

export function ownerForm(el: Element, formId?: string): HTMLFormElement | null {
  if (formId !== undefined) {
    const root = el.getRootNode();
    if (root instanceof Document || root instanceof ShadowRoot) {
      const target = root.getElementById(formId);
      return target instanceof HTMLFormElement ? target : null;
    }
    return null;
  }
  return el.closest("form");
}

function defaultSubmitButton(form: HTMLFormElement): HTMLButtonElement | HTMLInputElement | undefined {
  const root = form.getRootNode();
  const scope = root instanceof Document || root instanceof ShadowRoot ? root : form;
  return [...scope.querySelectorAll<HTMLElement>("button, input[type=submit], input[type=image]")].find(
    (el): el is HTMLButtonElement | HTMLInputElement =>
      (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) &&
      el.form === form &&
      (el.type === "submit" || el.type === "image"),
  );
}

const segmentInputs = /* @__PURE__ */ new WeakSet<HTMLInputElement>();
const nudgedSubmitEvents = /* @__PURE__ */ new WeakSet<Event>();

export type ValidityFlag = Exclude<keyof ValidityState, "valid">;

const heldComponentValidity = /* @__PURE__ */ new WeakMap<
  HTMLInputElement,
  { message: string; app: string; flag: ValidityFlag | undefined }
>();

export function setComponentValidity(
  el: HTMLInputElement,
  message: string,
  flag?: ValidityFlag,
): void {
  const held = heldComponentValidity.get(el);
  if ((held?.message ?? "") === message && held?.flag === flag) return;
  if (message) {
    if (held !== undefined) {
      held.message = message;
      held.flag = flag;
    } else {
      heldComponentValidity.set(el, {
        message,
        app: el.validity.customError ? el.validationMessage : "",
        flag,
      });
    }
    el.setCustomValidity(message);
  } else if (held !== undefined) {
    heldComponentValidity.delete(el);
    if (!el.willValidate || el.validationMessage === held.message) {
      el.setCustomValidity(held.app);
    }
  }
}

export function componentFlagOf(el: HTMLElement): ValidityFlag | undefined {
  if (!(el instanceof HTMLInputElement)) return undefined;
  const held = heldComponentValidity.get(el);
  return held !== undefined && el.validationMessage === held.message ? held.flag : undefined;
}

function blockingInputs(form: HTMLFormElement): HTMLInputElement[] {
  return [...form.elements].filter(
    (el): el is HTMLInputElement =>
      el instanceof HTMLInputElement && BLOCKS_IMPLICIT_SUBMISSION.has(el.type),
  );
}

export function submitImplicitly(form: HTMLFormElement | null | undefined): void {
  if (!form) return;
  const button = defaultSubmitButton(form);
  if (button) {
    if (!button.disabled) button.click();
    return;
  }
  const blocking = blockingInputs(form).filter((el) => !segmentInputs.has(el));
  if (blocking.length <= 1) form.requestSubmit();
}

export function bindSegmentSubmit(input: HTMLInputElement): () => void {
  segmentInputs.add(input);
  const doc = input.ownerDocument;
  const onKeydown = (event: KeyboardEvent) => {
    const target = event.composedPath()[0];
    const form = input.form;
    if (
      form === null ||
      event.key !== "Enter" ||
      event.defaultPrevented ||
      event.isComposing ||
      nudgedSubmitEvents.has(event) ||
      !(target instanceof HTMLInputElement) ||
      target.form !== form ||
      !BLOCKS_IMPLICIT_SUBMISSION.has(target.type)
    ) {
      return;
    }
    nudgedSubmitEvents.add(event);
    const fields = blockingInputs(form);
    if (
      defaultSubmitButton(form) === undefined &&
      fields.length > 1 &&
      fields.filter((el) => !segmentInputs.has(el)).length <= 1
    ) {
      form.requestSubmit();
    }
  };
  doc.addEventListener("keydown", onKeydown);
  return () => {
    segmentInputs.delete(input);
    doc.removeEventListener("keydown", onKeydown);
  };
}

export function watchFieldsetDisabled(el: Element, onChange: (disabled: boolean) => void): () => void {
  if (!(el instanceof Element)) return () => {};
  let disabled: boolean | undefined;
  let observer: MutationObserver | undefined;
  let active = true;

  const check = () => {
    let outermost: HTMLFieldSetElement | null = null;
    let now = false;
    for (let node = el.parentElement; node !== null; node = node.parentElement) {
      if (node instanceof HTMLFieldSetElement) {
        outermost = node;
        if (!now && node.disabled) {
          const legend = node.querySelector(":scope > legend");
          if (!legend?.contains(el)) now = true;
        }
      }
    }
    if (outermost !== null && typeof MutationObserver !== "undefined") {
      observer ??= new MutationObserver(check);
      observer.disconnect();
      for (let node = el.parentElement; node !== null; node = node.parentElement) {
        observer.observe(node, { childList: true, attributeFilter: ["disabled"] });
        if (node === outermost) break;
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

export interface FormResetWatcher {
  invalidate(): void;
  override(): void;
  stop(): void;
}

interface FormResetContext {
  readonly onReset: () => void;
  readonly onReconcile: (() => void) | undefined;
  readonly events: readonly Event[];
}

const formResetMachine = setup({
  schemas: {
    input: types<{ readonly onReset: () => void; readonly onReconcile?: (() => void) | undefined }>(),
    context: types<FormResetContext>(),
    events: {
      SCHEDULE: types<{ readonly event: Event }>(),
      OVERRIDE: types<{}>(),
      INVALIDATE: types<{}>(),
    },
  },
  actions: {
    applyReset: ({ context }: { context: FormResetContext }) => {
      if (context.events.some((event) => !event.defaultPrevented)) {
        context.onReset();
      }
    },
    applyReconcile: ({ context }: { context: FormResetContext }) => {
      if (context.events.some((event) => !event.defaultPrevented)) {
        context.onReconcile?.();
      }
    },
  },
}).createMachine({
  id: "formReset" as const,
  initial: "idle",
  context: ({ input }) => ({ onReset: input.onReset, onReconcile: input.onReconcile, events: [] }),
  states: {
    idle: {
      on: {
        SCHEDULE: ({ context, event }) => ({
          target: "pending",
          context: { ...context, events: [event.event] },
        }),
        OVERRIDE: () => ({}),
        INVALIDATE: () => ({}),
      },
    },
    pending: {
      after: {
        0: (args, enq) => {
          enq(args.actions.applyReset, args);
          return {
            target: "idle",
            context: { ...args.context, events: [] },
          };
        },
      },
      on: {
        SCHEDULE: ({ context, event }) => ({
          target: "pending",
          reenter: true,
          context: { ...context, events: [...context.events, event.event] },
        }),
        OVERRIDE: { target: "overridden" },
        INVALIDATE: ({ context }) => ({
          target: "idle",
          context: { ...context, events: [] },
        }),
      },
    },
    overridden: {
      after: {
        0: (args, enq) => {
          enq(args.actions.applyReconcile, args);
          return {
            target: "idle",
            context: { ...args.context, events: [] },
          };
        },
      },
      on: {
        SCHEDULE: ({ context, event }) => ({
          target: "pending",
          reenter: true,
          context: { ...context, events: [...context.events, event.event] },
        }),
        OVERRIDE: () => ({}),
        INVALIDATE: ({ context }) => ({
          target: "idle",
          context: { ...context, events: [] },
        }),
      },
    },
  },
});

export function watchFormReset(
  el: Element,
  getForm: () => HTMLFormElement | null,
  onReset: () => void,
  onReconcile?: () => void,
): FormResetWatcher {
  const root = el.getRootNode();
  const actor = createActor(formResetMachine, { input: { onReset, onReconcile } });
  actor.start();
  // Capture phase sees resets even if a form listener calls `stopPropagation()`, while the zero-delay
  // transition runs after target/bubble listeners so `event.defaultPrevented` is finalized.
  const handleReset = (event: Event) => {
    const form = getForm();
    if (form === null || event.target !== form) return;
    actor.send({ type: "SCHEDULE", event });
  };
  root.addEventListener("reset", handleReset, true);
  return {
    invalidate() {
      actor.send({ type: "INVALIDATE" });
    },
    override() {
      actor.send({ type: "OVERRIDE" });
    },
    stop() {
      root.removeEventListener("reset", handleReset, true);
      actor.stop();
    },
  };
}

export function dispatchNativeChange(
  getInput: () => HTMLInputElement | null | undefined,
  shouldDispatch?: () => boolean,
  events: readonly ("input" | "change")[] = ["input", "change"],
): void {
  void nextTick().then(() => {
    if (shouldDispatch !== undefined && !shouldDispatch()) return;
    const input = getInput();
    if (input === null || input === undefined || !input.isConnected) return;
    for (const type of events) {
      input.dispatchEvent(new Event(type, type === "input" ? { bubbles: true, composed: true } : { bubbles: true }));
    }
  });
}

type ValueControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isValueControl(el: HTMLElement): el is ValueControl {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

const valueWatchers = new WeakMap<HTMLElement, Set<() => void>>();
const valueRestores = new WeakMap<HTMLElement, () => void>();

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
