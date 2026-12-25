/* Toast region controller: coordinates toaster subscriptions, top-layer promotion, attention-based
   timer pauses, F6 / custom shortcut landmark focus, focus transfer on close, swipe pointer
   tracking, and polite/assertive live-region announcements.

   The attention rules, shortcut matching, focus return, and sentence announcement formatting follow
   ui-sdk's Toast (https://github.com/vercel-labs/ui, packages/core/src/components/toast/toast-api.ts
   and toast-dom.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc., licensed under the
   Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import { leaveTopLayer, promoteToTopLayer } from "../shared/top-layer.js";
import { isTextTarget, swipeDirections } from "./swipe.js";
import type { ToastRegionContext } from "./toast-context.js";
import { toastRegionMachine, type SwipeEndOutcome } from "./toast-machine.js";
import {
  closeToast,
  toast as sharedToaster,
  type ToastAlign,
  type ToastData,
  type ToastDismissReason,
  type ToastPauseReason,
  type ToastSide,
  type Toaster,
} from "./toaster.js";

export interface UseJokiToastOptions {
  readonly region: Readonly<ShallowRef<HTMLElement | null>>;
  readonly toaster: () => Toaster | undefined;
  readonly side: () => ToastSide;
  readonly align: () => ToastAlign;
  readonly maxVisible: () => number;
  readonly expanded: () => boolean;
  readonly shortcut: () => string | null;
  readonly explicitLabel: () => string | undefined;
}

const INTERACTIVE_TEXT_SELECTOR = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

const TABBABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(", ");

interface ParsedShortcut {
  readonly key: string;
  readonly alt: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly shift: boolean;
  readonly mod: boolean;
  readonly isFunctionKey: boolean;
}

function parseShortcut(shortcut: string): ParsedShortcut | null {
  const tokens = shortcut
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  let alt = false;
  let ctrl = false;
  let meta = false;
  let shift = false;
  let mod = false;
  let key = "";
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower === "alt" || lower === "option") alt = true;
    else if (lower === "ctrl" || lower === "control") ctrl = true;
    else if (lower === "meta" || lower === "cmd" || lower === "command") meta = true;
    else if (lower === "shift") shift = true;
    else if (lower === "mod") mod = true;
    else key = token;
  }
  if (!key) return null;
  return { key, alt, ctrl, meta, shift, mod, isFunctionKey: /^F\d+$/i.test(key) };
}

function formatAriaKeyshortcuts(shortcut: string): string | undefined {
  const parsed = parseShortcut(shortcut);
  if (!parsed) return undefined;
  const parts: string[] = [];
  if (parsed.ctrl || parsed.mod) parts.push("Control");
  if (parsed.alt) parts.push("Alt");
  if (parsed.shift) parts.push("Shift");
  if (parsed.meta) parts.push("Meta");
  parts.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key);
  return parts.join("+");
}

function isMacPlatform(): boolean {
  return typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
}

function matchesShortcut(event: KeyboardEvent, parsed: ParsedShortcut): boolean {
  const needCtrl = parsed.ctrl || (parsed.mod && !isMacPlatform());
  const needMeta = parsed.meta || (parsed.mod && isMacPlatform());
  if (event.altKey !== parsed.alt || event.ctrlKey !== needCtrl || event.metaKey !== needMeta || event.shiftKey !== parsed.shift) {
    return false;
  }
  const expectedLower = parsed.key.toLowerCase();
  if (event.key.toLowerCase() === expectedLower) return true;
  if (/^[a-z]$/.test(expectedLower) && event.code === `Key${expectedLower.toUpperCase()}`) return true;
  return false;
}

function joinSentences(texts: readonly string[]): string {
  return texts.reduce(
    (acc, text) => (acc ? `${acc}${/[.!?…。！？]$/u.test(acc) ? " " : ". "}${text}` : text),
    "",
  );
}

function focusAfterClose<T>(items: readonly T[], closing: T, fallback: T | undefined): T | undefined {
  const index = items.indexOf(closing);
  const rest = items.filter((entry) => entry !== closing);
  if (rest.length === 0) return fallback;
  return rest[Math.min(Math.max(index, 0), rest.length - 1)];
}

function tabbables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)].filter(
    (element) => element.tabIndex >= 0 && element.checkVisibility() && !element.closest("[inert]"),
  );
}

export function useJokiToast(options: UseJokiToastOptions) {
  const toastElements = new Map<string, HTMLElement>();
  const titleElements = new Map<string, HTMLElement>();
  const descriptionElements = new Map<string, HTMLElement>();
  const announcedVersions = new Map<string, number>();
  const pendingAnnouncements = new Set<string>();

  const politeAnnouncement = shallowRef("");
  const assertiveAnnouncement = shallowRef("");

  let announceTimer: ReturnType<typeof setTimeout> | undefined;
  let blurTimer: ReturnType<typeof setTimeout> | undefined;
  let returnTarget: HTMLElement | null = null;
  let enteredByShortcut = false;
  let swipeCleanup: (() => void) | undefined;

  const activeToaster = (): Toaster => options.toaster() ?? sharedToaster;

  function close(toastId: string, reason: ToastDismissReason, event?: Event): boolean {
    return closeToast(activeToaster(), toastId, reason, event);
  }

  function clearSwipeStyles(element: HTMLElement): void {
    element.removeAttribute("data-swiping");
    element.style.removeProperty("--joki-toast-swipe-x");
    element.style.removeProperty("--joki-toast-swipe-y");
  }

  function releaseSwipeListeners(): void {
    swipeCleanup?.();
    swipeCleanup = undefined;
  }

  function handleSwipeStart(toastId: string, pointerId: number): void {
    const element = toastElements.get(toastId);
    if (!element) return;
    element.ownerDocument.getSelection()?.removeAllRanges();
    element.setAttribute("data-swiping", "");
    try {
      element.setPointerCapture(pointerId);
    } catch {
      // Synthetic PointerEvents in tests have no active browser pointer to capture.
    }
  }

  function handleSwipeMove(toastId: string, offset: { readonly x: number; readonly y: number }): void {
    const element = toastElements.get(toastId);
    if (!element) return;
    element.style.setProperty("--joki-toast-swipe-x", `${offset.x}px`);
    element.style.setProperty("--joki-toast-swipe-y", `${offset.y}px`);
  }

  function handleSwipeEnd(outcome: SwipeEndOutcome): void {
    releaseSwipeListeners();
    const element = toastElements.get(outcome.toastId);
    if (element) element.removeAttribute("data-swiping");
    if (outcome.direction && close(outcome.toastId, "swipe", outcome.event)) {
      element?.setAttribute("data-swipe-direction", outcome.direction);
      return;
    }
    if (element) clearSwipeStyles(element);
  }

  function handleSwipeCancel(toastId: string): void {
    releaseSwipeListeners();
    const element = toastElements.get(toastId);
    if (element) clearSwipeStyles(element);
  }

  const actor = useActorRef(toastRegionMachine, {
    input: {
      now: () => Date.now(),
      onExpire: (id) => {
        close(id, "timeout");
      },
      onSwipeStart: handleSwipeStart,
      onSwipeMove: handleSwipeMove,
      onSwipeEnd: handleSwipeEnd,
      onSwipeCancel: handleSwipeCancel,
    },
  });

  const items = useSelector(actor, (snapshot) => snapshot.context.items);
  const pauseReasons = useSelector(actor, (snapshot) => snapshot.context.pauseReasons);
  const activeCount = computed(() => items.value.filter((item) => !item.leaving).length);
  const hasToasts = computed(() => activeCount.value > 0);
  const expanded = computed(
    () => options.expanded() || pauseReasons.value.has("item-hover") || pauseReasons.value.has("focus-in"),
  );
  const ariaKeyshortcuts = computed(() => {
    if (!hasToasts.value) return undefined;
    const shortcut = options.shortcut();
    return shortcut ? formatAriaKeyshortcuts(shortcut) : undefined;
  });
  const regionLabel = computed(() => (hasToasts.value ? (options.explicitLabel() ?? "Notifications") : undefined));

  function textForToast(toastData: ToastData): string {
    const parts: string[] = [];
    const titleEl = titleElements.get(toastData.id);
    if (titleEl && !titleEl.hidden) {
      const text = titleEl.textContent?.trim();
      if (text) parts.push(text);
    }
    const descEl = descriptionElements.get(toastData.id);
    if (descEl && !descEl.hidden) {
      const text = descEl.textContent?.trim();
      if (text) parts.push(text);
    }
    if (parts.length > 0) return joinSentences(parts);
    const rootEl = toastElements.get(toastData.id);
    const rootText = rootEl?.textContent?.trim();
    if (rootText) return rootText;
    return joinSentences(
      [toastData.title, toastData.description].filter((part): part is string => typeof part === "string" && part.length > 0),
    );
  }

  function flushAnnouncements(): void {
    announceTimer = undefined;
    const polite: string[] = [];
    const assertive: string[] = [];
    for (const item of items.value) {
      if (item.leaving || !pendingAnnouncements.has(item.toast.id)) continue;
      const text = textForToast(item.toast);
      if (!text) continue;
      if (item.toast.priority === "assertive") assertive.push(text);
      else polite.push(text);
    }
    pendingAnnouncements.clear();
    if (polite.length > 0) {
      const next = joinSentences(polite);
      if (politeAnnouncement.value === next) {
        politeAnnouncement.value = "";
        queueMicrotask(() => {
          politeAnnouncement.value = next;
        });
      } else {
        politeAnnouncement.value = next;
      }
    }
    if (assertive.length > 0) {
      const next = joinSentences(assertive);
      if (assertiveAnnouncement.value === next) {
        assertiveAnnouncement.value = "";
        queueMicrotask(() => {
          assertiveAnnouncement.value = next;
        });
      } else {
        assertiveAnnouncement.value = next;
      }
    }
  }

  function scheduleAnnouncements(): void {
    if (announceTimer !== undefined) return;
    announceTimer = setTimeout(flushAnnouncements, 50);
  }

  function moveFocusFromClosing(closingId: string): void {
    const closingEl = toastElements.get(closingId);
    if (!closingEl) return;
    const doc = closingEl.ownerDocument;
    if (!closingEl.contains(doc.activeElement)) return;

    const currentItems = items.value;
    const candidates: HTMLElement[] = [];
    for (const item of currentItems) {
      if (item.toast.id !== closingId && item.leaving) continue;
      const el = toastElements.get(item.toast.id);
      if (el) candidates.push(el);
    }
    const fallback = returnTarget?.isConnected ? returnTarget : undefined;
    const target = focusAfterClose(candidates, closingEl, fallback);
    if (target) target.focus({ preventScroll: true });
  }

  function syncFromToaster(): void {
    const previousActiveIds = new Set(items.value.filter((item) => !item.leaving).map((item) => item.toast.id));
    const queued = activeToaster().toasts();
    actor.send({ type: "SYNC_QUEUE", queued, maxVisible: options.maxVisible() });

    const currentItems = items.value;
    for (const item of currentItems) {
      if (!item.leaving) continue;
      if (previousActiveIds.has(item.toast.id)) {
        moveFocusFromClosing(item.toast.id);
      }
      if (!toastElements.has(item.toast.id)) {
        completeExit(item.toast.id);
      }
    }

    const queuedIds = new Set(queued.map((t) => t.id));
    for (const id of announcedVersions.keys()) {
      if (!queuedIds.has(id)) announcedVersions.delete(id);
    }

    let added = false;
    for (const item of currentItems) {
      if (item.leaving) continue;
      if (announcedVersions.get(item.toast.id) === item.toast.version) continue;
      announcedVersions.set(item.toast.id, item.toast.version);
      pendingAnnouncements.add(item.toast.id);
      added = true;
    }

    if (added) {
      const regionEl = options.region.value;
      if (regionEl && regionEl.isConnected && !regionEl.contains(regionEl.ownerDocument.activeElement)) {
        if (!regionEl.matches(":popover-open") || regionEl.ownerDocument.querySelector("dialog:modal") !== null) {
          promoteToTopLayer(regionEl);
        }
      }
      scheduleAnnouncements();
    }
  }

  function returnFocus(): void {
    enteredByShortcut = false;
    if (returnTarget?.isConnected) {
      returnTarget.focus({ preventScroll: true });
    }
  }

  function focus(): boolean {
    const regionEl = options.region.value;
    if (!regionEl) return false;
    const doc = regionEl.ownerDocument;
    const active = doc.activeElement;
    if (active instanceof HTMLElement && regionEl.contains(active)) {
      returnFocus();
      return true;
    }
    const firstActive = items.value.find((item) => !item.leaving);
    if (!firstActive) return false;
    const firstEl = toastElements.get(firstActive.toast.id);
    if (!firstEl) return false;
    returnTarget = active instanceof HTMLElement ? active : null;
    enteredByShortcut = true;
    firstEl.focus({ preventScroll: true });
    return true;
  }

  function pause(reason: ToastPauseReason): void {
    actor.send({ type: "PAUSE", reason });
  }

  function resume(reason: ToastPauseReason): void {
    actor.send({ type: "RESUME", reason });
  }

  function hold(toastId: string): void {
    actor.send({ type: "HOLD", id: toastId });
  }

  function release(toastId: string): void {
    actor.send({ type: "RELEASE", id: toastId });
  }

  function completeExit(toastId: string): void {
    actor.send({ type: "EXIT_COMPLETE", id: toastId });
  }

  function registerToastElement(toastId: string, element: HTMLElement | null): void {
    if (element) toastElements.set(toastId, element);
    else toastElements.delete(toastId);
  }

  function registerPartElement(toastId: string, part: "title" | "description", element: HTMLElement | null): void {
    const map = part === "title" ? titleElements : descriptionElements;
    if (element) map.set(toastId, element);
    else map.delete(toastId);
  }

  function startSwipe(toastId: string, element: HTMLElement, down: PointerEvent): void {
    if (!down.isPrimary || (down.pointerType === "mouse" && down.button !== 0)) return;
    const item = items.value.find((entry) => entry.toast.id === toastId);
    if (!item || item.leaving || !item.toast.dismissible) return;
    if (down.target instanceof Element && down.target.closest(INTERACTIVE_TEXT_SELECTOR)) return;
    if (down.pointerType === "mouse" && isTextTarget(down)) return;

    const directions = swipeDirections(options.side(), options.align(), isRightToLeft(element));
    const view = element.ownerDocument.defaultView ?? window;

    releaseSwipeListeners();
    const onMove = (event: PointerEvent) => {
      actor.send({
        type: "SWIPE_MOVE",
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
      });
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      releaseSwipeListeners();
      actor.send({
        type: "SWIPE_UP",
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        event,
      });
    };
    const onCancel = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      releaseSwipeListeners();
      actor.send({ type: "SWIPE_CANCEL", pointerId: event.pointerId });
    };

    view.addEventListener("pointermove", onMove);
    view.addEventListener("pointerup", onUp);
    view.addEventListener("pointercancel", onCancel);
    swipeCleanup = () => {
      view.removeEventListener("pointermove", onMove);
      view.removeEventListener("pointerup", onUp);
      view.removeEventListener("pointercancel", onCancel);
    };

    actor.send({
      type: "SWIPE_DOWN",
      toastId,
      pointerId: down.pointerId,
      x: down.clientX,
      y: down.clientY,
      time: down.timeStamp,
      directions,
    });
  }

  function onRegionKeydown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || !enteredByShortcut) return;
    const regionEl = options.region.value;
    if (!regionEl || !returnTarget?.isConnected) return;
    const stops = tabbables(regionEl);
    const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
    if (event.target !== edge) return;
    event.preventDefault();
    returnFocus();
  }

  function onPointerEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    pause("item-hover");
  }

  function onPointerLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    resume("item-hover");
  }

  function onFocusIn(event: FocusEvent): void {
    const regionEl = options.region.value;
    if (!regionEl) return;
    const from = event.relatedTarget;
    if (!pauseReasons.value.has("focus-in") && from instanceof HTMLElement && !regionEl.contains(from)) {
      returnTarget = from;
    }
    pause("focus-in");
  }

  function onFocusOut(event: FocusEvent): void {
    const regionEl = options.region.value;
    if (!regionEl) return;
    const to = event.relatedTarget;
    if (to instanceof Node) {
      if (!regionEl.contains(to)) {
        enteredByShortcut = false;
        resume("focus-in");
      }
      return;
    }
    const doc = regionEl.ownerDocument;
    queueMicrotask(() => {
      if (!doc.hasFocus() || !regionEl.contains(doc.activeElement)) {
        enteredByShortcut = false;
        resume("focus-in");
      }
    });
  }

  let stopToaster: (() => void) | undefined;
  let stopDomListeners: (() => void) | undefined;
  let mounted = false;

  function connectToaster(): void {
    stopToaster?.();
    const current = activeToaster();
    stopToaster = current.subscribe(syncFromToaster);
    syncFromToaster();
  }

  onMounted(() => {
    mounted = true;
    const regionEl = options.region.value;
    if (!regionEl) return;
    promoteToTopLayer(regionEl);

    const doc = regionEl.ownerDocument;
    const view = doc.defaultView ?? window;

    const onVisibility = () => {
      if (doc.visibilityState === "hidden") pause("page-hide");
      else resume("page-hide");
    };
    const onWindowBlur = () => {
      clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (doc.activeElement?.tagName !== "IFRAME") pause("window-blur");
      });
    };
    const onWindowFocus = () => {
      clearTimeout(blurTimer);
      blurTimer = undefined;
      resume("window-blur");
    };
    const onDocumentKeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (!hasToasts.value) return;
      const shortcut = options.shortcut();
      if (!shortcut) return;
      const parsed = parseShortcut(shortcut);
      if (!parsed || !matchesShortcut(event, parsed)) return;
      if (!parsed.isFunctionKey && !parsed.alt && !parsed.ctrl && !parsed.meta && !parsed.mod) {
        if (event.target instanceof Element && event.target.closest(INTERACTIVE_TEXT_SELECTOR)) return;
      }
      if (focus()) event.preventDefault();
    };

    doc.addEventListener("visibilitychange", onVisibility);
    view.addEventListener("blur", onWindowBlur);
    view.addEventListener("focus", onWindowFocus);
    doc.addEventListener("keydown", onDocumentKeydown);
    stopDomListeners = () => {
      doc.removeEventListener("visibilitychange", onVisibility);
      view.removeEventListener("blur", onWindowBlur);
      view.removeEventListener("focus", onWindowFocus);
      doc.removeEventListener("keydown", onDocumentKeydown);
    };

    if (doc.visibilityState === "hidden") pause("page-hide");
    connectToaster();
    resume("detached");
  });

  watch(
    () => [options.toaster(), options.maxVisible()] as const,
    () => {
      if (mounted) connectToaster();
    },
  );

  onBeforeUnmount(() => {
    mounted = false;
    pause("detached");
    stopToaster?.();
    stopToaster = undefined;
    stopDomListeners?.();
    stopDomListeners = undefined;
    releaseSwipeListeners();
    clearTimeout(announceTimer);
    clearTimeout(blurTimer);
    const regionEl = options.region.value;
    if (regionEl) leaveTopLayer(regionEl);
  });

  return {
    items,
    activeCount,
    hasToasts,
    expanded,
    regionLabel,
    ariaKeyshortcuts,
    politeAnnouncement,
    assertiveAnnouncement,
    registerToastElement,
    registerPartElement,
    completeExit,
    close,
    startSwipe,
    hold,
    release,
    focus,
    pause,
    resume,
    listeners: {
      onKeydown: onRegionKeydown,
      onPointerenter: onPointerEnter,
      onPointerleave: onPointerLeave,
      onFocusin: onFocusIn,
      onFocusout: onFocusOut,
    },
  };
}

type ToastButtonStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "pending"; readonly toastId: string }
  | { readonly kind: "failed"; readonly error: unknown };

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

export function useToastButton(region: ToastRegionContext, getToastId: () => string) {
  const status = shallowRef<ToastButtonStatus>({ kind: "idle" });
  const pending = computed(() => status.value.kind === "pending");
  const error = computed(() => (status.value.kind === "failed" ? status.value.error : undefined));

  onBeforeUnmount(() => {
    if (status.value.kind === "pending") {
      region.release(status.value.toastId);
    }
  });

  function run(
    handler: ((event?: Event) => unknown) | undefined,
    opts: { readonly dismiss: boolean; readonly reason: "action" | "close-press"; readonly event?: Event },
  ): void {
    if (status.value.kind === "pending") return;
    const id = getToastId();
    if (!handler) {
      if (opts.dismiss) region.close(id, opts.reason, opts.event);
      return;
    }
    let result: unknown;
    try {
      result = handler(opts.event);
    } catch (caught) {
      status.value = { kind: "failed", error: caught };
      return;
    }
    if (isPromiseLike(result)) {
      status.value = { kind: "pending", toastId: id };
      region.hold(id);
      void Promise.resolve(result).then(
        () => {
          region.release(id);
          status.value = { kind: "idle" };
          if (opts.dismiss) region.close(id, opts.reason, opts.event);
        },
        (caught: unknown) => {
          region.release(id);
          status.value = { kind: "failed", error: caught };
        },
      );
      return;
    }
    status.value = { kind: "idle" };
    if (opts.dismiss) region.close(id, opts.reason, opts.event);
  }

  return { pending, error, run };
}
