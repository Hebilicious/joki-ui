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
import { createHoverIntent, HOVER_CARD_HOVER_PRESET } from "../shared/hover-intent.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import type { PlacementOptions } from "../shared/placement.js";

export interface JokiHoverCardOptions {
  readonly open: Ref<boolean>;
  readonly trigger: MaybeRefOrGetter<HTMLElement | null>;
  readonly panel: MaybeRefOrGetter<HTMLElement | null>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions>;
  readonly role?: MaybeRefOrGetter<"region" | "dialog">;
  readonly openDelay?: MaybeRefOrGetter<number>;
  readonly closeDelay?: MaybeRefOrGetter<number>;
  readonly disabled?: MaybeRefOrGetter<boolean>;
  readonly panelId?: string;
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
  keyboard: boolean;
  readonly onKeydown: (event: KeyboardEvent) => void;
  readonly onPointer: () => void;
  readonly onWindowBlur: (event: Event) => void;
}

const trackers = new WeakMap<Document, ModalityTracker>();

function acquireModality(doc: Document): () => void {
  let tracker = trackers.get(doc);
  if (tracker === undefined) {
    const view = doc.defaultView;
    const state: ModalityTracker = {
      count: 0,
      keyboard: false,
      onKeydown(event: KeyboardEvent) {
        const modifierOnly =
          event.metaKey || event.ctrlKey || event.altKey || MODIFIER_KEYS.test(event.key);
        if (event.key === "Tab" || !modifierOnly) {
          state.keyboard = true;
        }
      },
      onPointer() {
        state.keyboard = false;
      },
      onWindowBlur(event: Event) {
        if (event.target === view) {
          state.keyboard = false;
        }
      },
    };
    doc.addEventListener("keydown", state.onKeydown, true);
    doc.addEventListener("pointerdown", state.onPointer, true);
    doc.addEventListener("touchstart", state.onPointer, { capture: true, passive: true });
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
    doc.removeEventListener("pointerdown", current.onPointer, true);
    doc.removeEventListener("touchstart", current.onPointer, true);
    doc.defaultView?.removeEventListener("blur", current.onWindowBlur);
    trackers.delete(doc);
  };
}

function isKeyboardFocus(doc: Document): boolean {
  return trackers.get(doc)?.keyboard === true;
}

function restoreFocus(element: HTMLElement): void {
  const tracker = trackers.get(element.ownerDocument);
  if (tracker !== undefined) tracker.keyboard = false;
  element.focus({ preventScroll: true });
}

function isTabbable(element: HTMLElement): boolean {
  if (element.tabIndex < 0 || element.matches(":disabled")) return false;
  if (element.closest("[hidden], [inert]") !== null) return false;
  return typeof element.checkVisibility !== "function" || element.checkVisibility();
}

function getTabbables(container: ParentNode): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)].filter(isTabbable);
}

function focusFirstFocusable(candidates: readonly HTMLElement[], doc: Document): boolean {
  for (const candidate of candidates) {
    candidate.focus({ preventScroll: true });
    if (doc.activeElement === candidate) return true;
  }
  return false;
}

function findNextTabbablesAfter(trigger: HTMLElement, panel: HTMLElement): HTMLElement[] {
  const outside = getTabbables(trigger.ownerDocument).filter((el) => !panel.contains(el));
  const index = outside.indexOf(trigger);
  return index >= 0 ? outside.slice(index + 1) : [];
}

export function useJokiHoverCard(options: JokiHoverCardOptions) {
  const readTrigger = () => toValue(options.trigger);
  const readPanel = () => toValue(options.panel);
  const readDisabled = () => toValue(options.disabled) ?? false;
  const readOpenDelay = () => toValue(options.openDelay) ?? HOVER_CARD_HOVER_PRESET.openDelay;
  const readCloseDelay = () => toValue(options.closeDelay) ?? HOVER_CARD_HOVER_PRESET.closeDelay;

  let active = true;
  let releaseModality: (() => void) | undefined;
  let detachWindowBlur: (() => void) | undefined;
  let detachOpenListeners: (() => void) | undefined;

  function setOpen(next: boolean): void {
    if (!active || options.open.value === next) return;
    options.open.value = next;
    void nextTick(() => {
      if (active && options.open.value !== next) {
        hoverIntent.syncOpen(options.open.value);
      }
    });
  }

  function isInside(target: EventTarget | null | undefined): boolean {
    if (!(target instanceof Node)) return false;
    return Boolean(readTrigger()?.contains(target) || readPanel()?.contains(target));
  }

  function attachOpenListeners(): void {
    if (typeof document === "undefined" || detachOpenListeners !== undefined) return;
    const doc = readTrigger()?.ownerDocument ?? readPanel()?.ownerDocument ?? document;

    const onDocumentKeydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (!options.open.value) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };

    const onDocumentFocusin = (event: FocusEvent) => {
      if (!options.open.value || isInside(event.target)) return;
      setOpen(false);
    };

    doc.addEventListener("keydown", onDocumentKeydown);
    doc.addEventListener("focusin", onDocumentFocusin);
    detachOpenListeners = () => {
      doc.removeEventListener("keydown", onDocumentKeydown);
      doc.removeEventListener("focusin", onDocumentFocusin);
      detachOpenListeners = undefined;
    };
  }

  const popover = useJokiPopover({
    open: options.open,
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
    focusDelay: readOpenDelay,
    trigger: readTrigger,
    content: readPanel,
    warmGroup: null,
    disabled: readDisabled,
    onOpen: () => setOpen(true),
    onClose: () => setOpen(false),
  });

  watch(
    () => options.open.value,
    (next) => {
      if (!active) return;
      hoverIntent.syncOpen(next);
      if (next) {
        attachOpenListeners();
      } else {
        detachOpenListeners?.();
      }
    },
  );

  onMounted(() => {
    const doc = readTrigger()?.ownerDocument ?? document;
    const view = doc.defaultView;
    releaseModality = acquireModality(doc);

    const onWindowBlur = (event: Event) => {
      if (event.target !== view || !active) return;
      hoverIntent.clear();
      if (options.open.value) setOpen(false);
    };
    view?.addEventListener("blur", onWindowBlur);
    detachWindowBlur = () => {
      view?.removeEventListener("blur", onWindowBlur);
      detachWindowBlur = undefined;
    };

    if (options.open.value) {
      hoverIntent.syncOpen(true);
      attachOpenListeners();
    }
  });

  onBeforeUnmount(() => {
    active = false;
    detachOpenListeners?.();
    detachWindowBlur?.();
    releaseModality?.();
    releaseModality = undefined;
    hoverIntent.dispose();
  });

  function handleTriggerFocus(event: FocusEvent): void {
    if (!active) return;
    const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : readTrigger();
    if (target === null || !isKeyboardFocus(target.ownerDocument)) return;
    hoverIntent.focus();
  }

  function handleTriggerBlur(event: FocusEvent): void {
    if (!active) return;
    hoverIntent.blur(event);
    if (options.open.value && !isInside(event.relatedTarget)) {
      setOpen(false);
    }
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || event.shiftKey || !options.open.value) return;
    const panel = readPanel();
    if (panel === null) return;
    const stops = getTabbables(panel);
    if (stops.length === 0) return;
    if (focusFirstFocusable(stops, panel.ownerDocument)) {
      event.preventDefault();
    }
  }

  function handlePanelKeydown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || !options.open.value) return;
    const panel = readPanel();
    const trigger = readTrigger();
    if (panel === null || trigger === null) return;
    const doc = panel.ownerDocument;
    const stops = getTabbables(panel);
    const first = stops[0];
    const last = stops[stops.length - 1];
    const focused = doc.activeElement;
    if (event.shiftKey && (first === undefined || focused === first || focused === panel)) {
      trigger.focus({ preventScroll: true });
      if (doc.activeElement === trigger) {
        event.preventDefault();
      }
      return;
    }
    if (!event.shiftKey && (last === undefined || focused === last)) {
      const candidates = findNextTabbablesAfter(trigger, panel);
      if (focusFirstFocusable(candidates, doc)) {
        event.preventDefault();
        setOpen(false);
      }
    }
  }

  function handlePanelFocusout(event: FocusEvent): void {
    if (!active || !options.open.value || isInside(event.relatedTarget)) return;
    setOpen(false);
  }

  const trigger = computed(() => ({
    ...popover.trigger,
    "data-disabled": readDisabled() ? "" : undefined,
    onPointerenter: (event: PointerEvent) => {
      if (active) hoverIntent.enterTrigger(event);
    },
    onPointerleave: (event: PointerEvent) => {
      if (active) hoverIntent.leaveTrigger(event);
    },
    onFocus: handleTriggerFocus,
    onBlur: handleTriggerBlur,
    onKeydown: handleTriggerKeydown,
  }));

  const panel = computed(() => ({
    ...popover.panel,
    onPointerenter: (event: PointerEvent) => {
      if (active) hoverIntent.enterContent(event);
    },
    onPointerleave: (event: PointerEvent) => {
      if (active) hoverIntent.leaveContent(event);
    },
    onFocusout: handlePanelFocusout,
    onKeydown: handlePanelKeydown,
  }));

  return {
    panelId: popover.panelId,
    get trigger() {
      return trigger.value;
    },
    get panel() {
      return panel.value;
    },
  };
}
