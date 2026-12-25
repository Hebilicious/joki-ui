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

import { useActorRef } from "@xstate/vue";
import { computed, nextTick, onBeforeUnmount, onMounted, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";
import { createActor, createCallbackLogic, setup, types } from "xstate";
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

const modalityMachine = setup({
  schemas: {
    events: {
      KEY_NAV: types<{}>(),
      POINTER: types<{}>(),
      WINDOW_BLUR: types<{}>(),
      RESTORE_START: types<{}>(),
      RESTORE_END: types<{}>(),
    },
  },
}).createMachine({
  id: "hoverCardModality" as const,
  initial: "pointer",
  states: {
    pointer: {
      on: {
        KEY_NAV: () => ({ target: "keyboard" }),
        POINTER: () => ({}),
        WINDOW_BLUR: () => ({ target: "windowAway" }),
        RESTORE_START: () => ({ target: "restoring" }),
        RESTORE_END: () => ({}),
      },
    },
    keyboard: {
      on: {
        KEY_NAV: () => ({}),
        POINTER: () => ({ target: "pointer" }),
        WINDOW_BLUR: () => ({ target: "windowAway" }),
        RESTORE_START: () => ({ target: "restoring" }),
        RESTORE_END: () => ({}),
      },
    },
    windowAway: {
      on: {
        KEY_NAV: () => ({ target: "keyboard" }),
        POINTER: () => ({ target: "pointer" }),
        WINDOW_BLUR: () => ({}),
        RESTORE_START: () => ({ target: "restoring" }),
        RESTORE_END: () => ({}),
      },
    },
    restoring: {
      on: {
        KEY_NAV: () => ({}),
        POINTER: () => ({}),
        WINDOW_BLUR: () => ({}),
        RESTORE_START: () => ({}),
        RESTORE_END: () => ({ target: "pointer" }),
      },
    },
  },
});

interface ModalityTracker {
  count: number;
  readonly actor: ReturnType<typeof createActor<typeof modalityMachine>>;
  readonly onKeydown: (event: KeyboardEvent) => void;
  readonly onPointer: () => void;
  readonly onWindowBlur: (event: Event) => void;
}

const trackers = new WeakMap<Document, ModalityTracker>();

function acquireModality(doc: Document): () => void {
  let tracker = trackers.get(doc);
  if (tracker === undefined) {
    const view = doc.defaultView;
    const actor = createActor(modalityMachine);
    actor.start();
    const state: ModalityTracker = {
      count: 0,
      actor,
      onKeydown(event: KeyboardEvent) {
        const modifierOnly =
          event.metaKey || event.ctrlKey || event.altKey || MODIFIER_KEYS.test(event.key);
        if (event.key === "Tab" || !modifierOnly) {
          actor.send({ type: "KEY_NAV" });
        }
      },
      onPointer() {
        actor.send({ type: "POINTER" });
      },
      onWindowBlur(event: Event) {
        if (event.target === view) {
          actor.send({ type: "WINDOW_BLUR" });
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
    current.actor.stop();
    trackers.delete(doc);
  };
}

function isKeyboardFocus(doc: Document): boolean {
  const tracker = trackers.get(doc);
  return tracker !== undefined && tracker.actor.getSnapshot().matches("keyboard");
}

function restoreFocus(element: HTMLElement): void {
  const tracker = trackers.get(element.ownerDocument);
  tracker?.actor.send({ type: "RESTORE_START" });
  try {
    element.focus({ preventScroll: true });
  } finally {
    tracker?.actor.send({ type: "RESTORE_END" });
  }
}

interface TransitionMachineInput {
  readonly onSync: (open: boolean, reason: HoverCardOpenChangeReason) => void;
  readonly onRejected: () => void;
}

interface TransitionMachineContext {
  readonly input: TransitionMachineInput;
  readonly targetOpen: boolean | null;
  readonly reason: HoverCardOpenChangeReason | null;
}

const awaitTickActor = createCallbackLogic<{ type: never }>(({ sendBack }) => {
  let active = true;
  void nextTick()
    .then(() => nextTick())
    .then(() => {
      if (active) sendBack({ type: "TICK_EXPIRED" });
    });
  return () => {
    active = false;
  };
});

const transitionMachine = setup({
  schemas: {
    input: types<TransitionMachineInput>(),
    context: types<TransitionMachineContext>(),
    events: {
      REQUEST: types<{ readonly open: boolean; readonly reason: HoverCardOpenChangeReason }>(),
      SYNC: types<{ readonly open: boolean }>(),
      TICK_EXPIRED: types<{}>(),
    },
  },
  actors: {
    awaitTick: awaitTickActor,
  },
  actions: {
    notifySync: (
      { context, event }: { context: TransitionMachineContext; event: { readonly open: boolean } },
    ) => {
      const reason =
        context.targetOpen === event.open && context.reason !== null ? context.reason : "imperative";
      context.input.onSync(event.open, reason);
    },
    notifyRejected: ({ context }: { context: TransitionMachineContext }) => {
      context.input.onRejected();
    },
  },
}).createMachine({
  id: "hoverCardTransition" as const,
  initial: "settled",
  context: ({ input }) => ({ input, targetOpen: null, reason: null }),
  states: {
    settled: {
      on: {
        REQUEST: ({ context, event }) => ({
          target: "pending",
          context: { ...context, targetOpen: event.open, reason: event.reason },
        }),
        SYNC: (args, enq) => {
          enq(args.actions.notifySync, args);
          return {};
        },
      },
    },
    pending: {
      invoke: {
        src: "awaitTick",
      },
      on: {
        REQUEST: ({ context, event }) => ({
          target: "pending",
          reenter: true,
          context: { ...context, targetOpen: event.open, reason: event.reason },
        }),
        SYNC: (args, enq) => {
          enq(args.actions.notifySync, args);
          return {
            target: "settled",
            context: { ...args.context, targetOpen: null, reason: null },
          };
        },
        TICK_EXPIRED: (args, enq) => {
          enq(args.actions.notifyRejected, args);
          return {
            target: "settled",
            context: { ...args.context, targetOpen: null, reason: null },
          };
        },
      },
    },
  },
});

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

  let releaseModality: (() => void) | undefined;
  let detachWindowBlur: (() => void) | undefined;
  let detachOpenListeners: (() => void) | undefined;

  const isActive = () => transition.getSnapshot().status === "active";

  function applyOpen(next: boolean, reason: HoverCardOpenChangeReason): void {
    if (!isActive() || options.open.value === next) return;
    transition.send({ type: "REQUEST", open: next, reason });
    options.open.value = next;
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
      applyOpen(false, "escape-key");
    };

    const onDocumentFocusin = (event: FocusEvent) => {
      if (!options.open.value || isInside(event.target)) return;
      applyOpen(false, "focus-out");
    };

    doc.addEventListener("keydown", onDocumentKeydown);
    doc.addEventListener("focusin", onDocumentFocusin);
    detachOpenListeners = () => {
      doc.removeEventListener("keydown", onDocumentKeydown);
      doc.removeEventListener("focusin", onDocumentFocusin);
      detachOpenListeners = undefined;
    };
  }

  const transition = useActorRef(transitionMachine, {
    input: {
      onSync: (next, reason) => {
        hoverIntent.syncOpen(next);
        if (next) {
          attachOpenListeners();
        } else {
          detachOpenListeners?.();
        }
        options.onOpenChange?.(next, reason);
      },
      onRejected: () => {
        hoverIntent.syncOpen(options.open.value);
      },
    },
  });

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

  watch(
    () => options.open.value,
    (next) => {
      if (!isActive()) return;
      transition.send({ type: "SYNC", open: next });
    },
  );

  onMounted(() => {
    const doc = readTrigger()?.ownerDocument ?? document;
    const view = doc.defaultView;
    releaseModality = acquireModality(doc);

    const onWindowBlur = (event: Event) => {
      if (event.target !== view || !isActive()) return;
      hoverIntent.clear();
      if (options.open.value) {
        applyOpen(false, "window-blur");
      }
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
    detachOpenListeners?.();
    detachWindowBlur?.();
    releaseModality?.();
    releaseModality = undefined;
    hoverIntent.dispose();
  });

  function handleTriggerFocus(event: FocusEvent): void {
    if (!isActive()) return;
    const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : readTrigger();
    if (target === null || !isKeyboardFocus(target.ownerDocument)) return;
    hoverIntent.focus();
  }

  function handleTriggerBlur(event: FocusEvent): void {
    if (!isActive()) return;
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
    const active = doc.activeElement;
    if (event.shiftKey && (first === undefined || active === first || active === panel)) {
      trigger.focus({ preventScroll: true });
      if (doc.activeElement === trigger) {
        event.preventDefault();
      }
      return;
    }
    if (!event.shiftKey && (last === undefined || active === last)) {
      const candidates = findNextTabbablesAfter(trigger, panel);
      if (focusFirstFocusable(candidates, doc)) {
        event.preventDefault();
        applyOpen(false, "focus-out");
      }
    }
  }

  function handlePanelFocusout(event: FocusEvent): void {
    if (!isActive() || !options.open.value || isInside(event.relatedTarget)) return;
    const doc = readPanel()?.ownerDocument ?? document;
    applyOpen(false, event.relatedTarget === null && !doc.hasFocus() ? "window-blur" : "focus-out");
  }

  const trigger = computed(() => ({
    ...popover.trigger,
    "data-disabled": readDisabled() ? "" : undefined,
    onPointerenter: (event: PointerEvent) => {
      if (isActive()) hoverIntent.enterTrigger(event);
    },
    onPointerleave: (event: PointerEvent) => {
      if (isActive()) hoverIntent.leaveTrigger(event);
    },
    onFocus: handleTriggerFocus,
    onBlur: handleTriggerBlur,
    onKeydown: handleTriggerKeydown,
  }));

  const panel = computed(() => ({
    ...popover.panel,
    onPointerenter: (event: PointerEvent) => {
      if (isActive()) hoverIntent.enterContent(event);
    },
    onPointerleave: (event: PointerEvent) => {
      if (isActive()) hoverIntent.leaveContent(event);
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
