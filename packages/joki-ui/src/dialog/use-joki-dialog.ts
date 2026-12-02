/* A modal dialog on the native <dialog>: `showModal()` gives the top layer, the inert page, ::backdrop and Escape (the
   `cancel` event), and this composable adds what the browser leaves out: the `open` model, adopting a dialog that a
   script opened before the app loaded, initial and return focus, Tab wrapping inside (Chromium moves it on to the
   browser's own controls), an outside press that closes on click, and the scroll lock.

   The behaviour follows ui-sdk's Dialog (https://github.com/vercel-labs/ui, packages/core/src/components/dialog, commit
   c4d98a8), adapted to the native <dialog>. ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License,
   Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */
import { onBeforeUnmount, onMounted, watch, type Ref, type ShallowRef } from "vue";
import { lockScroll } from "./scroll-lock.js";

export interface JokiDialogOptions {
  readonly open: Ref<boolean>;
  readonly dialog: Readonly<ShallowRef<HTMLDialogElement | null>>;
  readonly trigger: () => HTMLElement | null;
  /** Whether Escape and an outside press close the dialog. A trigger, a Close part and `open` always can. */
  readonly dismissible: () => boolean;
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

/** The elements in the dialog that Tab stops at, in page order. */
function tabStops(dialog: HTMLDialogElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.tabIndex >= 0 && element.checkVisibility() && !element.closest("[inert]"),
  );
}

/** `[autofocus]`, else the first focusable element, else the dialog itself. */
function initialFocusTarget(dialog: HTMLDialogElement): HTMLElement {
  return dialog.querySelector<HTMLElement>("[autofocus]") ?? tabStops(dialog)[0] ?? dialog;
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
  let releaseScroll: (() => void) | undefined;
  // The element focused before this dialog opened it, for a dialog without a trigger.
  let focusedBefore: Element | null = null;
  // Whether the current press went down on the backdrop: a press that starts in a field and is released over the
  // backdrop, as when a text selection is dragged out, clicks the dialog but must not close it.
  let pressedBackdrop = false;

  function show(element: HTMLDialogElement): void {
    // A dialog that a script already opened with `showModal()` keeps its focus, caret and text.
    if (!element.matches(":modal")) {
      focusedBefore = document.activeElement;
      if (element.open) element.close();
      element.showModal();
      initialFocusTarget(element).focus();
    }
    releaseScroll ??= lockScroll();
  }

  function hide(element: HTMLDialogElement): void {
    releaseScroll?.();
    releaseScroll = undefined;
    if (!element.open) return;
    const hadFocus = element.contains(document.activeElement);
    element.close();
    const returnTo = options.trigger() ?? focusedBefore;
    focusedBefore = null;
    if (hadFocus && returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
  }

  watch(
    open,
    (shown) => {
      const element = dialog.value;
      if (element === null) return;
      if (shown) show(element);
      else hide(element);
    },
    { flush: "post" },
  );

  onMounted(() => {
    const element = dialog.value;
    if (element === null) return;
    // Adoption: a dialog open before hydration becomes open state, which the watcher then leaves as it is.
    if (element.open) open.value = true;
    else if (open.value) show(element);
  });

  onBeforeUnmount(() => {
    releaseScroll?.();
    releaseScroll = undefined;
    dialog.value?.close();
  });

  const listeners = {
    // Escape. The browser would close the dialog itself; the model closes it instead, so `dismissible` can refuse. A
    // script's `showModal()` reaches the model only with the `toggle` event, a task of its own: an Escape before it
    // finds the model still closed, so the dialog itself is closed; the `toggle` that follows does not report it open.
    onCancel(event: Event) {
      event.preventDefault();
      if (!options.dismissible()) return;
      const element = dialog.value;
      if (open.value) open.value = false;
      else if (element !== null) hide(element);
    },
    // The dialog opened without the model: a script's `showModal()` after hydration, such as joki-ui/early's
    // `openDialogOnInput` on its shortcut. The model opens, and `show` keeps the dialog's focus as it is.
    onToggle(event: ToggleEvent) {
      if (event.newState === "open" && !open.value) open.value = true;
    },
    // The dialog closed without the model: a form with `method="dialog"`, a script's `close()`, or an Escape pressed
    // again and again, which Chromium stops letting a page cancel.
    onClose() {
      if (dialog.value?.open === false) open.value = false;
    },
    // Tab from the last stop goes to the first, and Shift+Tab from the first (or the dialog itself) to the last. A
    // dialog nested inside handles the keys first and prevents their default when it wraps.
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
      pressedBackdrop = element !== null && onBackdrop(element, event);
    },
    onClick(event: MouseEvent) {
      const element = dialog.value;
      const outside = pressedBackdrop && element !== null && onBackdrop(element, event);
      pressedBackdrop = false;
      if (outside && options.dismissible()) open.value = false;
    },
  };

  return { listeners };
}
