/* A modal dialog on the native <dialog>: `showModal()` gives the top layer, the inert page, ::backdrop and Escape (the
   `cancel` event), and this composable adds what the browser leaves out: the `open` model, adopting a dialog that a
   script opened before the app loaded, initial and return focus, Tab wrapping inside (Chromium moves it on to the
   browser's own controls), an outside press that closes on click, and the scroll lock.

   The behaviour follows ui-sdk's Dialog (https://github.com/vercel-labs/ui, packages/core/src/components/dialog, commit
   c4d98a8), adapted to the native <dialog>. ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License,
   Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */
import { onBeforeUnmount, onMounted, watch, type Ref, type ShallowRef } from "vue";
import { useActorRef } from "@xstate/vue";
import { createReconciler } from "../shared/controllable.js";
import { dialogMachine } from "./dialog-machine.js";
import { lockScroll } from "./scroll-lock.js";

export interface JokiDialogOptions {
  readonly open: Ref<boolean>;
  readonly reconcileOpen?: () => boolean;
  readonly dialog: Readonly<ShallowRef<HTMLDialogElement | null>>;
  readonly trigger: () => HTMLElement | null;
  readonly dismissible: () => boolean;
  readonly closeOnOutsidePress?: boolean;
  readonly preferredFocus?: (stops: readonly HTMLElement[]) => HTMLElement | undefined;
}

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(", ");

function tabStops(dialog: HTMLDialogElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) =>
      element.tabIndex >= 0 && !element.matches(":disabled") && element.checkVisibility() && !element.closest("[inert]"),
  );
}

function initialFocusTarget(
  dialog: HTMLDialogElement,
  preferredFocus?: (stops: readonly HTMLElement[]) => HTMLElement | undefined,
): HTMLElement {
  const auto = dialog.querySelector<HTMLElement>("[autofocus]");
  if (auto !== null && !auto.matches(":disabled") && auto.checkVisibility() && !auto.closest("[inert]")) {
    return auto;
  }
  const stops = tabStops(dialog);
  return preferredFocus?.(stops) ?? stops[0] ?? dialog;
}

/** A press on the backdrop: the browser targets the dialog itself, at a point outside its box. */
function onBackdrop(dialog: HTMLDialogElement, event: MouseEvent): boolean {
  if (event.target !== dialog) return false;
  const box = dialog.getBoundingClientRect();
  const inside =
    event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  return !inside;
}

export function useJokiDialog(options: JokiDialogOptions) {
  const { open, dialog } = options;
  const allowsOutsidePress = () => options.closeOnOutsidePress !== false && options.dismissible();
  const desiredOpen = () => (options.reconcileOpen !== undefined ? options.reconcileOpen() : open.value);
  const reconciler = createReconciler();
  let releaseScroll: (() => void) | undefined;
  let focusedBefore: Element | null = null;

  function show(element: HTMLDialogElement): void {
    if (!element.matches(":modal")) {
      focusedBefore = document.activeElement;
      if (element.open) element.close();
      element.showModal();
      initialFocusTarget(element, options.preferredFocus).focus();
    }
    releaseScroll ??= lockScroll();
  }

  function hide(element: HTMLDialogElement): void {
    releaseScroll?.();
    releaseScroll = undefined;
    // When a script calls `dialog.close()` directly, the browser may already have closed the element and run
    // focus fixup to `document.body` before `onClose` reaches here.
    const hadFocus =
      element.contains(document.activeElement) || (!element.open && document.activeElement === document.body);
    if (element.open) element.close();
    const returnTo = options.trigger() ?? focusedBefore;
    focusedBefore = null;
    if (hadFocus && returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
  }

  const actor = useActorRef(dialogMachine, {
    input: {
      show: () => {
        if (dialog.value) show(dialog.value);
      },
      hide: () => {
        if (dialog.value) hide(dialog.value);
      },
      dismiss: () => {
        open.value = false;
      },
    },
  });

  function reconcileDialog(): void {
    const element = dialog.value;
    if (element === null) return;
    const expected = desiredOpen();
    if (expected && !element.open) {
      if (actor.getSnapshot().matches("closed")) actor.send({ type: "OPEN" });
      else show(element);
    } else if (!expected && element.open) {
      if (actor.getSnapshot().matches("open")) actor.send({ type: "CLOSE" });
      else hide(element);
    }
  }

  watch(open, (shown) => actor.send({ type: shown ? "OPEN" : "CLOSE" }), { flush: "post" });

  onMounted(() => {
    const element = dialog.value;
    if (element === null) return;
    if (element.open && !open.value) {
      open.value = true;
      reconciler.schedule(reconcileDialog);
    } else if (open.value) {
      actor.send({ type: "OPEN" });
    }
  });

  onBeforeUnmount(() => {
    releaseScroll?.();
    releaseScroll = undefined;
    dialog.value?.close();
  });

  const listeners = {
    // A script's `showModal()` queues `toggle` in a separate task, so an immediate Escape fires `cancel` while the model is still closed.
    onCancel(event: Event) {
      event.preventDefault();
      if (options.dismissible()) actor.send({ type: "CANCEL" });
    },
    onToggle(event: ToggleEvent) {
      if (event.newState === "open" && !open.value) {
        open.value = true;
        reconciler.schedule(reconcileDialog);
      }
    },
    // `<form method="dialog">`, script `close()`, or repeated Escape (which Chromium stops letting pages cancel) close the element directly.
    onClose() {
      if (dialog.value?.open === false) {
        if (open.value) {
          open.value = false;
          reconciler.schedule(reconcileDialog);
        }
      }
    },
    onKeydown(event: KeyboardEvent) {
      const element = dialog.value;
      if (event.key !== "Tab" || event.defaultPrevented || element === null) return;
      const stops = tabStops(element);
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        return;
      }
      let wrapTo: HTMLElement | undefined;
      if (event.shiftKey && (event.target === first || event.target === element)) wrapTo = last;
      if (!event.shiftKey && event.target === last) wrapTo = first;
      if (wrapTo === undefined) return;
      event.preventDefault();
      wrapTo.focus();
    },
    onPointerdown(event: PointerEvent) {
      const element = dialog.value;
      actor.send({ type: "PRESS", backdrop: allowsOutsidePress() && element !== null && onBackdrop(element, event) });
    },
    onClick(event: MouseEvent) {
      const element = dialog.value;
      actor.send({ type: "CLICK", backdrop: allowsOutsidePress() && element !== null && onBackdrop(element, event) });
    },
  };

  return { listeners };
}
