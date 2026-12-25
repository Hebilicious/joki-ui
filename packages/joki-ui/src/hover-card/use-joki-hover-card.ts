/* Hover card behavior built on `useJokiPopover` and `createHoverIntent`: 600/300 ms hover delays,
   safe-area pointer corridor, keyboard-only focus opening, Tab flow from trigger into the card,
   dismissal on focus loss, outside press, window blur, and document-level Escape (WCAG 1.4.13).

   The hover-card preset delays, keyboard-focus modality filtering, and Tab flow behavior follow the
   design of ui-sdk's HoverCard and popup foundation (https://github.com/vercel-labs/ui,
   packages/core/src/components/hover-card/hover-card.ts and
   packages/core/src/foundation/{kernel/modality,popups/popup,popups/popup-features}.ts,
   commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, nextTick, onBeforeUnmount, onMounted, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";
import { useJokiPopover } from "../popover/use-joki-popover.js";
import {
  createHoverIntent,
  HOVER_CARD_HOVER_PRESET,
  type HoverCloseDetails,
} from "../shared/hover-intent.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import type { PlacementOptions } from "../shared/placement.js";
import type { HoverCardOpenChangeReason } from "./hover-card-context.js";

export interface JokiHoverCardOptions {
  readonly open: Ref<boolean>;
  readonly trigger: MaybeRefOrGetter<HTMLElement | null>;
  readonly panel: MaybeRefOrGetter<HTMLElement | null>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions>;
  readonly role?: MaybeRefOrGetter<"region" | "dialog">;
  readonly openDelay?: MaybeRefOrGetter<number>;
  readonly closeDelay?: MaybeRefOrGetter<number>;
  readonly focusDelay?: MaybeRefOrGetter<number | undefined>;
  readonly disabled?: MaybeRefOrGetter<boolean>;
  readonly panelId?: string;
  readonly onOpenChange?: (open: boolean, reason: HoverCardOpenChangeReason) => void;
}

const TABBABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(", ");

const MODIFIER_KEYS = /^(Meta|Control|Alt|Shift)$/;

interface ModalityTracker {
  count: number;
  modality: "keyboard" | "pointer";
  windowLeft: boolean;
  restoring: boolean;
  onKeydown: (event: KeyboardEvent) => void;
  onPointerdown: () => void;
  onTouchstart: () => void;
  onWindowBlur: (event: Event) => void;
}

const trackers = new WeakMap<Document, ModalityTracker>();

function acquireModality(doc: Document): () => void {
  let tracker = trackers.get(doc);
  if (tracker === undefined) {
    const view = doc.defaultView;
    const state: ModalityTracker = {
      count: 0,
      modality: "pointer",
      windowLeft: false,
      restoring: false,
      onKeydown(event: KeyboardEvent) {
        state.windowLeft = false;
        const modifierOnly =
          event.metaKey || event.ctrlKey || event.altKey || MODIFIER_KEYS.test(event.key);
        if (event.key === "Tab" || !modifierOnly) {
          state.modality = "keyboard";
        }
      },
      onPointerdown() {
        state.modality = "pointer";
        state.windowLeft = false;
      },
      onTouchstart() {
        state.modality = "pointer";
        state.windowLeft = false;
      },
      onWindowBlur(event: Event) {
        if (event.target === view) {
          state.windowLeft = true;
        }
      },
    };
    doc.addEventListener("keydown", state.onKeydown, true);
    doc.addEventListener("pointerdown", state.onPointerdown, true);
    doc.addEventListener("touchstart", state.onTouchstart, { capture: true, passive: true });
    view?.addEventListener("blur", state.onWindowBlur);
    trackers.set(doc, state);
    tracker = state;
  }
  tracker.count += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const current = trackers.get(doc);
    if (current === undefined) return;
    current.count -= 1;
    if (current.count > 0) return;
    doc.removeEventListener("keydown", current.onKeydown, true);
    doc.removeEventListener("pointerdown", current.onPointerdown, true);
    doc.removeEventListener("touchstart", current.onTouchstart, true);
    doc.defaultView?.removeEventListener("blur", current.onWindowBlur);
    trackers.delete(doc);
  };
}

function isKeyboardFocus(doc: Document): boolean {
  const tracker = trackers.get(doc);
  return tracker !== undefined && tracker.modality === "keyboard" && !tracker.restoring && !tracker.windowLeft;
}

function restoreFocus(element: HTMLElement): void {
  const tracker = trackers.get(element.ownerDocument);
  if (tracker !== undefined) tracker.restoring = true;
  try {
    element.focus({ preventScroll: true });
  } finally {
    if (tracker !== undefined) tracker.restoring = false;
  }
}

function isTabbable(element: HTMLElement): boolean {
  if (element.tabIndex < 0) return false;
  if (element.closest("[hidden], [inert]") !== null) return false;
  return typeof element.checkVisibility !== "function" || element.checkVisibility();
}

function getTabbables(container: ParentNode): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)].filter(isTabbable);
}

function findNextTabbableAfter(trigger: HTMLElement, panel: HTMLElement): HTMLElement | null {
  const outside = getTabbables(trigger.ownerDocument).filter((el) => !panel.contains(el));
  const index = outside.indexOf(trigger);
  return index >= 0 ? (outside[index + 1] ?? null) : null;
}

function mapHoverCloseReason(reason: HoverCloseDetails["reason"]): HoverCardOpenChangeReason {
  switch (reason) {
    case "hover-leave":
      return "hover-leave";
    case "focus-leave":
      return "focus-out";
    case "warm-group":
    case "imperative":
      return "imperative";
  }
}

export function useJokiHoverCard(options: JokiHoverCardOptions) {
  const readTrigger = () => toValue(options.trigger);
  const readPanel = () => toValue(options.panel);
  const readDisabled = () => toValue(options.disabled) ?? false;
  const readOpenDelay = () => toValue(options.openDelay) ?? HOVER_CARD_HOVER_PRESET.openDelay;
  const readCloseDelay = () => toValue(options.closeDelay) ?? HOVER_CARD_HOVER_PRESET.closeDelay;
  const readFocusDelay = () => toValue(options.focusDelay) ?? readOpenDelay();

  let pendingTransition: { readonly open: boolean; readonly reason: HoverCardOpenChangeReason } | null = null;
  let disposed = false;
  let releaseModality: (() => void) | undefined;
  let detachOpenListeners: (() => void) | undefined;

  function applyOpen(next: boolean, reason: HoverCardOpenChangeReason): void {
    if (disposed || options.open.value === next) return;
    pendingTransition = { open: next, reason };
    options.open.value = next;
    void nextTick(() => {
      if (disposed || pendingTransition === null) return;
      pendingTransition = null;
      hoverIntent.syncOpen(options.open.value);
    });
  }

  function isInside(target: EventTarget | null | undefined): boolean {
    if (!(target instanceof Node)) return false;
    return Boolean(readTrigger()?.contains(target) || readPanel()?.contains(target));
  }

  const popoverOpen = computed<boolean>({
    get: () => options.open.value,
    set: (next) => {
      if (!next && options.open.value) {
        applyOpen(false, "outside-press");
      } else {
        options.open.value = next;
      }
    },
  });

  const popover = useJokiPopover({
    open: popoverOpen,
    trigger: options.trigger,
    panel: options.panel,
    ...(options.panelId !== undefined ? { panelId: options.panelId } : {}),
    placement: () => toValue(options.placement) ?? {},
    role: () => toValue(options.role) ?? "region",
    focusOnOpen: () => false,
    restoreFocus,
    triggerTogglesOpen: () => false,
  });

  const hoverIntent = createHoverIntent({
    preset: "hoverCard",
    openDelay: readOpenDelay,
    closeDelay: readCloseDelay,
    focusDelay: readFocusDelay,
    trigger: readTrigger,
    content: readPanel,
    warmGroup: null,
    disabled: readDisabled,
    onOpen: ({ by }) => {
      applyOpen(true, by === "focus" ? "trigger-focus" : "trigger-hover");
    },
    onClose: ({ reason }) => {
      applyOpen(false, mapHoverCloseReason(reason));
    },
  });

  function attachOpenListeners(): void {
    if (typeof document === "undefined" || detachOpenListeners !== undefined) return;
    const doc = readTrigger()?.ownerDocument ?? readPanel()?.ownerDocument ?? document;
    const view = doc.defaultView;

    const onDocumentKeydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (!options.open.value) return;
      event.preventDefault();
      event.stopPropagation();
      applyOpen(false, "escape-key");
    };

    const onDocumentFocusin = (event: FocusEvent) => {
      if (!options.open.value || isInside(event.target)) return;
      applyOpen(false, "focus-out");
    };

    const onWindowBlur = (event: Event) => {
      if (event.target !== view) return;
      hoverIntent.clear();
      if (options.open.value) {
        applyOpen(false, "window-blur");
      }
    };

    doc.addEventListener("keydown", onDocumentKeydown);
    doc.addEventListener("focusin", onDocumentFocusin);
    view?.addEventListener("blur", onWindowBlur);
    detachOpenListeners = () => {
      doc.removeEventListener("keydown", onDocumentKeydown);
      doc.removeEventListener("focusin", onDocumentFocusin);
      view?.removeEventListener("blur", onWindowBlur);
      detachOpenListeners = undefined;
    };
  }

  watch(
    () => options.open.value,
    (next) => {
      if (disposed) return;
      const reason =
        pendingTransition !== null && pendingTransition.open === next ? pendingTransition.reason : "imperative";
      pendingTransition = null;
      hoverIntent.syncOpen(next);
      if (next) {
        attachOpenListeners();
      } else {
        detachOpenListeners?.();
      }
      options.onOpenChange?.(next, reason);
    },
  );

  onMounted(() => {
    const doc = readTrigger()?.ownerDocument ?? document;
    releaseModality = acquireModality(doc);
    if (options.open.value) {
      hoverIntent.syncOpen(true);
      attachOpenListeners();
    }
  });

  onBeforeUnmount(() => {
    disposed = true;
    detachOpenListeners?.();
    releaseModality?.();
    releaseModality = undefined;
    hoverIntent.dispose();
  });

  function handleTriggerFocus(event: FocusEvent): void {
    if (disposed) return;
    const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : readTrigger();
    if (target === null || !isKeyboardFocus(target.ownerDocument)) return;
    hoverIntent.focus();
  }

  function handleTriggerBlur(event: FocusEvent): void {
    if (disposed) return;
    hoverIntent.blur(event);
    if (options.open.value && !isInside(event.relatedTarget)) {
      const doc = readTrigger()?.ownerDocument ?? document;
      applyOpen(false, event.relatedTarget === null && !doc.hasFocus() ? "window-blur" : "focus-out");
    }
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || event.shiftKey || !options.open.value) return;
    const panel = readPanel();
    if (panel === null) return;
    const first = getTabbables(panel)[0];
    if (first === undefined) return;
    event.preventDefault();
    first.focus({ preventScroll: true });
  }

  function handlePanelKeydown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || !options.open.value) return;
    const panel = readPanel();
    const trigger = readTrigger();
    if (panel === null || trigger === null) return;
    const stops = getTabbables(panel);
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = panel.ownerDocument.activeElement;
    if (event.shiftKey && (first === undefined || active === first || active === panel)) {
      event.preventDefault();
      trigger.focus({ preventScroll: true });
      return;
    }
    if (!event.shiftKey && (last === undefined || active === last)) {
      const next = findNextTabbableAfter(trigger, panel);
      if (next !== null) {
        event.preventDefault();
        next.focus({ preventScroll: true });
        applyOpen(false, "focus-out");
      }
    }
  }

  function handlePanelFocusout(event: FocusEvent): void {
    if (!options.open.value || isInside(event.relatedTarget)) return;
    const doc = readPanel()?.ownerDocument ?? document;
    applyOpen(false, event.relatedTarget === null && !doc.hasFocus() ? "window-blur" : "focus-out");
  }

  const trigger = computed(() => ({
    ...popover.trigger,
    "data-disabled": readDisabled() ? "" : undefined,
    onPointerenter: (event: PointerEvent) => {
      if (!disposed) hoverIntent.enterTrigger(event);
    },
    onPointerleave: (event: PointerEvent) => {
      if (!disposed) hoverIntent.leaveTrigger(event);
    },
    onFocus: handleTriggerFocus,
    onBlur: handleTriggerBlur,
    onKeydown: handleTriggerKeydown,
  }));

  const panel = computed(() => ({
    ...popover.panel,
    onPointerenter: (event: PointerEvent) => {
      if (!disposed) hoverIntent.enterContent(event);
    },
    onPointerleave: (event: PointerEvent) => {
      if (!disposed) hoverIntent.leaveContent(event);
    },
    onFocusout: handlePanelFocusout,
    onKeydown: handlePanelKeydown,
  }));

  return {
    panelId: popover.panelId,
    dismiss: (reason: HoverCardOpenChangeReason) => applyOpen(false, reason),
    get trigger() {
      return trigger.value;
    },
    get panel() {
      return panel.value;
    },
  };
}
