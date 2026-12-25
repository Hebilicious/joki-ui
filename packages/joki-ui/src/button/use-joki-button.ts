/* Button behavior: native/link/other element attributes, disabled and focusableWhenDisabled,
   ancestor fieldset observation, keyboard activation, and async pending action tracking.

   The design follows ui-sdk's button primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/button/button.ts, packages/core/src/foundation/platform/button.ts,
   and packages/vue/src/button.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, onMounted, onScopeDispose, shallowRef, type Ref } from "vue";
import { callEventHandler } from "../shared/event-attrs.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { buttonMachine, DEFAULT_PENDING_ANNOUNCEMENT, isPromiseLike } from "./button-machine.js";

export type ButtonType = "button" | "submit" | "reset";

export interface ButtonState {
  readonly disabled: boolean;
  readonly pending: boolean;
  readonly error: unknown;
}

type ButtonElementKind = "button" | "link" | "other";

export interface UseJokiButtonOptions {
  readonly element: Ref<HTMLElement | null>;
  readonly as: () => string;
  readonly type: () => ButtonType;
  readonly disabled: () => boolean;
  readonly focusableWhenDisabled: () => boolean;
  readonly pendingAnnouncement: () => string | undefined;
  readonly hasHref: () => boolean;
  readonly onClickAttr: () => unknown;
  readonly onKeydownAttr: () => unknown;
  readonly onKeyupAttr: () => unknown;
}

function invokeClickHandlers(raw: unknown, event: MouseEvent): unknown {
  const handlers = Array.isArray(raw) ? raw : typeof raw === "function" ? [raw] : [];
  if (handlers.length === 0) return undefined;

  const waits: PromiseLike<unknown>[] = [];
  for (const fn of handlers) {
    if (typeof fn !== "function") continue;
    const result = (fn as (ev: MouseEvent) => unknown)(event);
    if (isPromiseLike(result)) waits.push(result);
  }
  if (waits.length === 0) return undefined;
  if (waits.length === 1) return waits[0];
  return Promise.allSettled(waits).then((settled) => {
    for (const entry of settled) {
      if (entry.status === "rejected") throw entry.reason;
    }
  });
}

function activateElement(el: HTMLElement | null): void {
  if (el === null) return;
  if (typeof el.click === "function") {
    el.click();
  } else {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }
}

export function useJokiButton(options: UseJokiButtonOptions) {
  const formDisabled = shallowRef(false);
  let spacePressed = false;

  const actor = useActorRef(buttonMachine, {
    input: {
      getAnnouncement: () => options.pendingAnnouncement() ?? DEFAULT_PENDING_ANNOUNCEMENT,
      getDocument: () =>
        options.element.value?.ownerDocument ?? (typeof document === "undefined" ? undefined : document),
    },
  });

  const pending = useSelector(actor, (snapshot) => snapshot.matches("pending"));
  const error = useSelector(actor, (snapshot) => snapshot.context.error);

  const disabled = computed<boolean>(() => options.disabled() || formDisabled.value);
  const unavailable = computed<boolean>(() => disabled.value || pending.value);

  const elementKind = computed<ButtonElementKind>(() => {
    const tag = options.as().toLowerCase();
    if (tag === "button") return "button";
    if (tag === "a" && options.hasHref()) return "link";
    return "other";
  });

  onMounted(() => {
    const el = options.element.value;
    if (el === null) return;
    const stopFieldset = watchFieldsetDisabled(el, (next) => {
      formDisabled.value = next;
    });
    onScopeDispose(stopFieldset);
  });

  const buttonProps = computed<Record<string, unknown>>(() => {
    const kind = elementKind.value;
    const isDisabled = disabled.value;
    const isPending = pending.value;
    const unfocusable = isDisabled && !options.focusableWhenDisabled();
    const nativeDisabled = kind === "button" && unfocusable;
    const ariaDisabled = isDisabled ? !nativeDisabled : isPending;
    const tabindex = kind === "link" ? (unfocusable ? -1 : undefined) : kind === "other" ? (unfocusable ? undefined : 0) : undefined;

    return {
      type: kind === "button" ? options.type() : undefined,
      role: kind === "other" ? "button" : undefined,
      disabled: nativeDisabled ? true : undefined,
      "aria-disabled": ariaDisabled ? "true" : undefined,
      "aria-busy": isPending ? "true" : undefined,
      tabindex,
      "data-disabled": isDisabled ? "" : undefined,
      "data-pending": isPending ? "" : undefined,
      onClick: (event: MouseEvent) => {
        if (unavailable.value) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        actor.send({
          type: "PRESS",
          run: () => invokeClickHandlers(options.onClickAttr(), event),
        });
      },
      onKeydown: (event: KeyboardEvent) => {
        if (isInputMethodKeydown(event)) return;
        if (unavailable.value) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            return;
          }
          callEventHandler(options.onKeydownAttr(), event);
          return;
        }
        callEventHandler(options.onKeydownAttr(), event);
        if (event.defaultPrevented) return;
        if (elementKind.value === "other" && event.target === event.currentTarget) {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!event.repeat) activateElement(options.element.value);
            return;
          }
          if (event.key === " ") {
            event.preventDefault();
            spacePressed = true;
          }
        }
      },
      onKeyup: (event: KeyboardEvent) => {
        if (isInputMethodKeydown(event)) return;
        const wasSpacePressed = spacePressed;
        if (event.key === " ") spacePressed = false;
        if (unavailable.value) {
          if (event.key === " ") {
            event.preventDefault();
            return;
          }
          callEventHandler(options.onKeyupAttr(), event);
          return;
        }
        callEventHandler(options.onKeyupAttr(), event);
        if (
          !event.defaultPrevented &&
          wasSpacePressed &&
          elementKind.value === "other" &&
          event.target === event.currentTarget &&
          event.key === " "
        ) {
          activateElement(options.element.value);
        }
      },
      onBlur: () => {
        spacePressed = false;
      },
    };
  });

  return {
    disabled,
    pending,
    error,
    buttonProps,
  };
}
