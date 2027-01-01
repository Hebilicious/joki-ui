/* Root composable for JokiNavigationMenu: WAI-ARIA disclosure navigation pattern with shared
   hover intent, safe-area pointer corridor, presence-backed exit animations, natural Tab flow
   across viewport/popup surfaces, non-wrapping RTL-aware arrow keys, and nested menu coordination.

   Adapted from ui-sdk's navigation menu (https://github.com/vercel-labs/ui,
   packages/core/src/components/navigation-menu/navigation-menu-api.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import { createHoverIntent, createHoverWarmGroup, createSafeArea, type HoverPoint } from "../shared/hover-intent.js";
import type { PlacementOptions } from "../shared/placement.js";
import { isRightToLeft, moveIndex, rovingStep } from "../shared/roving-focus.js";
import {
  createViewportSize,
  documentOrder,
  isAfter,
  isEditableField,
  isElementVisible,
  nextTabbable,
  tabbables,
} from "./navigation-menu-dom.js";
import {
  isModified,
  listKey,
  motionOf,
  opensElsewhere,
  type NavigationMenuMotion,
  type NavigationMenuOrientation,
} from "./navigation-menu-keyboard.js";
import {
  navigationMenuMachine,
  type NavigationMenuChangeDetails,
  type NavigationMenuOpener,
  type NavigationMenuValueChangeReason,
} from "./navigation-menu-machine.js";

export interface JokiNavigationMenuParent {
  readonly value: () => string | null;
  readonly item: string;
  readonly closeForLink: (event: Event) => void;
}

export interface JokiNavigationMenuOptions {
  readonly id: string;
  readonly modelValue: () => string | null | undefined;
  readonly defaultValue: () => string | null;
  readonly delay: () => number;
  readonly closeDelay: () => number;
  readonly openOnHover: () => boolean;
  readonly closeOnSelect: () => boolean;
  readonly orientation: () => NavigationMenuOrientation;
  readonly onUpdateModelValue: (value: string | null) => void;
  readonly onValueChange: (value: string | null, details: NavigationMenuChangeDetails) => void;
  readonly onOpenChangeComplete: (open: boolean) => void;
  readonly parent?: JokiNavigationMenuParent | undefined;
}

function encodeIdPart(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, (ch) => `_${ch.codePointAt(0)!.toString(16)}_`);
}

function ownsNavigationEvent(menuId: string, event: Event): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return true;
  const closest = target.closest<HTMLElement>("[data-joki-navigation-menu]");
  return closest === null || closest.dataset.jokiNavigationMenu === menuId;
}

interface TriggerEntry {
  readonly element: HTMLElement;
  readonly disabled: () => boolean;
}

export function useJokiNavigationMenu(options: JokiNavigationMenuOptions) {
  const controlledInitial = options.modelValue();
  const initialValue = controlledInitial !== undefined ? controlledInitial : (options.defaultValue() ?? null);
  const actor = useActorRef(navigationMenuMachine, {
    input: {
      initialValue,
      onAmbientFocusOut: (event) => {
        closeMenu("focus-out", event, false);
      },
    },
  });

  const snapshot = useSelector(actor, (s) => s);
  const value = computed(() => snapshot.value.context.value);
  const active = computed(() => snapshot.value.context.active);
  const previous = computed(() => snapshot.value.context.previous);
  const outgoing = computed(() => snapshot.value.context.outgoing);
  const switching = computed(() => snapshot.value.matches({ open: "switching" }));
  const forward = computed(() => snapshot.value.context.forward);
  const opener = computed(() => snapshot.value.context.opener);
  const pendingFocus = computed(() => snapshot.value.context.pendingFocus);
  const open = computed(() => value.value !== null);
  const orientation = computed(() => options.orientation());
  const nested = options.parent !== undefined;

  const rootEl = shallowRef<HTMLElement | null>(null);
  const listEl = shallowRef<HTMLElement | null>(null);
  const viewportEl = shallowRef<HTMLElement | null>(null);
  const viewportPresent = shallowRef(initialValue !== null);
  const hasViewport = computed(() => viewportEl.value !== null);
  const mounted = shallowRef(false);

  const triggers = new Map<string, TriggerEntry>();
  const contents = new Map<string, HTMLElement>();
  const contentRevision = shallowRef(0);
  const presentContents = shallowRef<ReadonlySet<string>>(new Set());
  const links = new Set<HTMLElement>();
  const indicatorUpdaters = new Set<() => void>();

  let pendingHoverKey: string | null = null;
  let pointerOn: string | null = null;
  let pointerFrom: HoverPoint | undefined;
  let pointerAt: HoverPoint | undefined;

  const warmGroup = createHoverWarmGroup({ windowMs: 300 });
  const safeArea = createSafeArea();

  function triggerId(key: string): string {
    return `${options.id}-trigger-${encodeIdPart(key)}`;
  }

  function contentId(key: string): string {
    return `${options.id}-content-${encodeIdPart(key)}`;
  }

  function viewportId(): string {
    return `${options.id}-viewport`;
  }

  function triggerOf(key: string | null): HTMLElement | null {
    return key === null ? null : (triggers.get(key)?.element ?? null);
  }

  function contentOf(key: string | null): HTMLElement | null {
    return key === null ? null : (contents.get(key) ?? null);
  }

  function relocatePanelFocus(from: string, to: string): void {
    const panel = contentOf(from);
    if (panel === null) return;
    const doc = panel.ownerDocument;
    if (!panel.contains(doc.activeElement)) return;
    triggerOf(from)?.focus({ preventScroll: true });
    if (panel.contains(doc.activeElement)) {
      triggerOf(to)?.focus({ preventScroll: true });
    }
    if (panel.contains(doc.activeElement)) {
      viewportEl.value?.focus({ preventScroll: true });
    }
    if (panel.contains(doc.activeElement)) {
      contentOf(to)?.focus({ preventScroll: true });
    }
  }

  function surfaceElement(): HTMLElement | null {
    if (viewportEl.value !== null) return viewportEl.value;
    return contentOf(value.value ?? active.value);
  }

  function orderedTriggerKeys(): string[] {
    return [...triggers.entries()]
      .sort(([, a], [, b]) => documentOrder(a.element, b.element))
      .map(([key]) => key);
  }

  function topLevelItems(): HTMLElement[] {
    const list = listEl.value;
    if (list === null) return [];
    const candidates: HTMLElement[] = [
      ...[...triggers.values()].map((entry) => entry.element),
      ...links,
    ];
    return candidates
      .filter((el) => {
        if (!list.contains(el)) return false;
        const enclosingContent = el.closest("[data-joki-nav-content]");
        if (enclosingContent !== null && list.contains(enclosingContent)) return false;
        return !el.matches(":disabled") && el.getAttribute("aria-disabled") !== "true";
      })
      .sort(documentOrder);
  }

  function notifyIndicators(): void {
    for (const update of indicatorUpdaters) update();
  }

  function syncHoverClosed(): void {
    if (hoverIntent.state !== "idle") hoverIntent.syncOpen(false);
  }

  function syncHoverExternalOpen(): void {
    if (hoverIntent.state !== "idle") hoverIntent.syncOpen(false);
    hoverIntent.syncOpen(true);
  }

  function commitOpenChangeComplete(isOpen: boolean): void {
    const ctx = actor.getSnapshot().context;
    if (isOpen !== (ctx.value !== null)) return;
    if (isOpen ? ctx.reportedOpen : !ctx.openedSinceClose) return;
    actor.send({ type: "MARK_REPORTED", open: isOpen });
    options.onOpenChangeComplete(isOpen);
  }

  function requestValueChange(
    nextValue: string | null,
    reason: NavigationMenuValueChangeReason,
    nextOpener: NavigationMenuOpener,
    event?: Event,
    focusPanel = false,
  ): boolean {
    if (nextValue === value.value) return false;
    let canceled = false;
    const details: NavigationMenuChangeDetails = {
      reason,
      event,
      cancel() {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
    };
    options.onValueChange(nextValue, details);
    if (canceled) return false;

    const wasClosed = value.value === null;
    const controlled = options.modelValue() !== undefined;
    if (controlled) {
      const staged = { value: nextValue, opener: nextOpener, focusPanel };
      actor.send({ type: "STAGE_CONTROLLED", staged });
      options.onUpdateModelValue(nextValue);
      queueMicrotask(() => {
        actor.send({ type: "CLEAR_CONTROLLED", expected: staged });
      });
    } else {
      if (nextValue === null) {
        actor.send({ type: "CLOSE" });
      } else {
        actor.send({
          type: "OPEN",
          value: nextValue,
          opener: nextOpener,
          order: orderedTriggerKeys(),
          focusPanel,
        });
      }
      options.onUpdateModelValue(nextValue);
    }

    if (nextValue !== null) {
      if (nextOpener !== "hover") {
        syncHoverExternalOpen();
      }
      if (wasClosed) {
        void nextTick(() => commitOpenChangeComplete(true));
      }
    } else {
      syncHoverClosed();
      safeArea.stop();
    }

    return true;
  }

  function openItem(
    key: string,
    reason: NavigationMenuValueChangeReason,
    by: NavigationMenuOpener,
    event?: Event,
    focusPanel = false,
  ): boolean {
    safeArea.stop();
    if (value.value === key) {
      if (opener.value !== by || focusPanel) {
        actor.send({ type: "UPGRADE_OPENER", opener: by, focusPanel });
        if (by !== "hover") {
          syncHoverExternalOpen();
        }
      }
      return true;
    }
    return requestValueChange(key, reason, by, event, focusPanel);
  }

  function closeMenu(
    reason: NavigationMenuValueChangeReason,
    event?: Event,
    returnFocus = false,
  ): boolean {
    const previousKey = value.value;
    if (previousKey === null) return false;
    const changed = requestValueChange(null, reason, "imperative", event);
    if (changed && returnFocus) {
      triggerOf(previousKey)?.focus({ preventScroll: true });
    }
    return changed;
  }

  const hoverIntent = createHoverIntent({
    openDelay: () => options.delay(),
    closeDelay: () => options.closeDelay(),
    trigger: () => triggerOf(value.value ?? pendingHoverKey),
    content: () => surfaceElement(),
    warmGroup,
    disabled: () => !options.openOnHover(),
    onOpen() {
      const key = pendingHoverKey;
      if (key === null) return;
      const entry = triggers.get(key);
      if (!entry || entry.disabled() || !options.openOnHover()) {
        syncHoverClosed();
        return;
      }
      openItem(key, "trigger-hover", "hover");
    },
    onClose({ reason }) {
      if (reason !== "hover-leave") return;
      if (opener.value !== "hover") return;
      closeMenu("trigger-hover", undefined, false);
    },
  });

  const viewportSize = createViewportSize({
    viewport: () => viewportEl.value,
    content: () => contentOf(value.value),
  });

  function trackPointer(event: PointerEvent): void {
    if (pointerAt?.x !== event.clientX || pointerAt?.y !== event.clientY) {
      pointerFrom = pointerAt;
      pointerAt = { x: event.clientX, y: event.clientY };
    }
  }

  function movingAlongBar(): boolean {
    if (!pointerFrom || !pointerAt) return false;
    const horizontal = orientation.value === "horizontal";
    const toward = Math.abs(horizontal ? pointerAt.y - pointerFrom.y : pointerAt.x - pointerFrom.x);
    const sideways = Math.abs(horizontal ? pointerAt.x - pointerFrom.x : pointerAt.y - pointerFrom.y);
    return sideways > toward * 3;
  }

  function onTriggerPointerEnter(key: string, event: PointerEvent, disabled: boolean): void {
    if (event.pointerType === "touch" || !options.openOnHover() || disabled) return;
    pointerOn = key;
    pendingHoverKey = key;
    trackPointer(event);

    if (value.value !== null) {
      if (value.value === key) {
        if (hoverIntent.state !== "open") hoverIntent.enterTrigger(event);
        return;
      }
      const switchTo = () => {
        if (hoverIntent.opener !== "hover") {
          syncHoverClosed();
          hoverIntent.enterTrigger(event);
        } else {
          if (hoverIntent.state !== "open") hoverIntent.enterTrigger(event);
          openItem(key, "trigger-hover", "hover", event);
        }
      };
      if (
        !movingAlongBar() &&
        safeArea.contains({ x: event.clientX, y: event.clientY }, () => {
          if (pointerOn === key) switchTo();
        })
      ) {
        if (hoverIntent.state !== "open") hoverIntent.enterTrigger(event);
        return;
      }
      switchTo();
      return;
    }

    if (hoverIntent.state !== "open") hoverIntent.enterTrigger(event);
  }

  function onTriggerPointerMove(key: string, event: PointerEvent, disabled: boolean): void {
    if (event.pointerType === "touch") return;
    trackPointer(event);
    if (safeArea.active() && value.value !== key) {
      onTriggerPointerEnter(key, event, disabled);
    }
  }

  function onTriggerPointerLeave(key: string, event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    trackPointer(event);
    if (pointerOn === key) pointerOn = null;
    const panel = surfaceElement();
    if (value.value === key && panel !== null) {
      const along = orientation.value === "horizontal" ? "y" : "x";
      safeArea.start({ x: event.clientX, y: event.clientY }, panel, along);
    }
    if (hoverIntent.state !== "idle") hoverIntent.leaveTrigger(event);
  }

  function onSurfacePointerEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    safeArea.stop();
    if (hoverIntent.state === "bridging" || hoverIntent.state === "closing") {
      hoverIntent.enterContent(event);
    }
  }

  function onSurfacePointerLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    const related = event.relatedTarget;
    if (related instanceof Node && triggerOf(value.value)?.contains(related)) return;
    if (hoverIntent.state === "open") hoverIntent.leaveContent(event);
  }

  function onTriggerPress(key: string, by: Exclude<NavigationMenuOpener, "hover" | "imperative">, event?: Event): void {
    const entry = triggers.get(key);
    if (entry?.disabled()) return;
    if (value.value !== key) {
      openItem(key, "trigger-press", by, event);
      return;
    }
    if (opener.value === "hover" && (by === "pointer" || by === "touch")) {
      openItem(key, "trigger-press", by, event);
      return;
    }
    closeMenu("trigger-press", event, false);
  }

  function onTriggerKeydown(key: string, event: KeyboardEvent): void {
    if (!ownsNavigationEvent(options.id, event)) return;
    if (event.key === "Tab" && !event.shiftKey && value.value === key) {
      const content = contentOf(key);
      const trigger = triggerOf(key);
      if (content !== null && trigger !== null) {
        const first = tabbables(content)[0];
        if (first !== undefined && nextTabbable(trigger) !== first) {
          event.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    }
  }

  function onListKeydown(event: KeyboardEvent): void {
    if (isModified(event) || !ownsNavigationEvent(options.id, event)) return;
    const list = listEl.value;
    const target = event.target;
    if (list === null || !(target instanceof HTMLElement)) return;
    const items = topLevelItems().filter(isElementVisible);
    const index = items.findIndex((item) => item === target || item.contains(target));
    if (index === -1) return;
    const step = listKey(event.key, orientation.value, isRightToLeft(list));
    if (step === undefined) return;
    if (step !== "enter") {
      event.preventDefault();
      items[moveIndex(index, step, items.length, false)]?.focus({ preventScroll: true });
      return;
    }
    const triggerMatch = [...triggers.entries()].find(([, entry]) => entry.element === items[index]);
    if (!triggerMatch || triggerMatch[1].disabled()) return;
    event.preventDefault();
    openItem(triggerMatch[0], "trigger-press", "keyboard", event, true);
  }

  function onSurfaceKeydown(event: KeyboardEvent, surface: HTMLElement): void {
    if (!ownsNavigationEvent(options.id, event)) return;
    if (event.key === "Escape" && value.value !== null) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu("escape-key", event, true);
      return;
    }
    if (event.key === "Tab" && value.value !== null) {
      const openContent = contentOf(value.value) ?? surface;
      const stops = tabbables(openContent);
      const target = event.target instanceof HTMLElement ? event.target : null;
      const trigger = triggerOf(value.value);
      if (event.shiftKey) {
        if (trigger !== null && (target === openContent || target === surface || target === stops[0])) {
          trigger.focus({ preventScroll: true });
          if (trigger.ownerDocument.activeElement === trigger) {
            event.preventDefault();
          }
        }
        return;
      }
      if (trigger !== null && stops.length > 0 && target === stops.at(-1)) {
        const after = nextTabbable(trigger, surface);
        if (after !== undefined) {
          event.preventDefault();
          after.focus({ preventScroll: true });
        } else {
          closeMenu("focus-out", event, false);
        }
        return;
      }
    }
    if (isModified(event) || isEditableField(event)) return;
    const step = rovingStep(event.key, "both", isRightToLeft(surface));
    if (step === undefined) return;
    const openContent = contentOf(value.value) ?? surface;
    const stops = tabbables(openContent);
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target === null) return;
    const index = stops.findIndex((stop) => stop === target || stop.contains(target));
    if (index === -1) return;
    event.preventDefault();
    stops[moveIndex(index, step, stops.length, false)]?.focus({ preventScroll: true });
  }

  function onRootKeydown(event: KeyboardEvent): void {
    if (!ownsNavigationEvent(options.id, event)) return;
    if (event.key === "Escape" && value.value !== null) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu("escape-key", event, true);
      return;
    }
    if (event.key !== "Tab" || value.value === null) return;
    const panel = surfaceElement();
    const openContent = contentOf(value.value);
    const trigger = triggerOf(value.value);
    const target = event.target;
    if (panel === null || openContent === null || trigger === null || !(target instanceof HTMLElement)) return;
    if (panel.contains(target)) return;

    if (!event.shiftKey) {
      const next = nextTabbable(target);
      if (next !== undefined && panel.contains(next) && isAfter(trigger, target)) {
        const after = nextTabbable(panel, panel);
        if (after !== undefined) {
          event.preventDefault();
          after.focus({ preventScroll: true });
        } else {
          closeMenu("focus-out", event, false);
        }
      }
      return;
    }

    if (isAfter(trigger, panel) && isAfter(panel, target)) return;
    if (nextTabbable(trigger, panel) !== target) return;
    const last = tabbables(openContent).at(-1);
    if (last === undefined) return;
    event.preventDefault();
    last.focus({ preventScroll: true });
  }

  function containsNode(node: Node | null): boolean {
    if (node === null) return false;
    return Boolean(rootEl.value?.contains(node) || surfaceElement()?.contains(node));
  }

  function hasOpenDescendantMenu(): boolean {
    const selector = `[data-joki-navigation-menu][data-state="open"]:not([data-joki-navigation-menu="${options.id}"])`;
    return Boolean(
      rootEl.value?.querySelector(selector) || surfaceElement()?.querySelector(selector),
    );
  }

  function onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || value.value === null) return;
    if (hasOpenDescendantMenu()) return;
    event.preventDefault();
    const activeEl = rootEl.value?.ownerDocument.activeElement ?? null;
    closeMenu("escape-key", event, containsNode(activeEl));
  }

  function onFocusOut(event: FocusEvent): void {
    if (value.value === null) return;
    const related = event.relatedTarget;
    if (related instanceof Node) {
      if (!containsNode(related)) {
        closeMenu("focus-out", event, false);
      }
      return;
    }
    queueMicrotask(() => {
      if (value.value === null) return;
      const doc = rootEl.value?.ownerDocument;
      if (!doc) return;
      if (!containsNode(doc.activeElement)) {
        actor.send({ type: "AMBIENT_FOCUS_OUT", event });
      }
    });
  }

  function onDocumentPointerDown(event: PointerEvent): void {
    if (value.value === null) return;
    const target = event.target;
    if (target instanceof Node && containsNode(target)) return;
    closeMenu("outside-press", event, false);
  }

  function onLinkClick(event: Event, linkCloseOnSelect: boolean | undefined): void {
    if (opensElsewhere(event)) return;
    if (!(linkCloseOnSelect ?? options.closeOnSelect())) return;
    queueMicrotask(() => {
      closeMenu("link-press", event, false);
      options.parent?.closeForLink(event);
    });
  }

  function closeForLink(event: Event): void {
    closeMenu("link-press", event, false);
    options.parent?.closeForLink(event);
  }

  function registerTrigger(key: string, element: HTMLElement | null, disabled: () => boolean): void {
    if (element === null) {
      triggers.delete(key);
    } else {
      triggers.set(key, { element, disabled });
    }
    notifyIndicators();
  }

  function registerContent(key: string, element: HTMLElement | null): void {
    if (element === null) {
      contents.delete(key);
    } else {
      contents.set(key, element);
    }
    contentRevision.value += 1;
  }

  function setContentPresent(key: string, present: boolean): void {
    const current = presentContents.value;
    if (current.has(key) === present) return;
    const next = new Set(current);
    if (present) next.add(key);
    else next.delete(key);
    presentContents.value = next;
  }

  function registerLink(element: HTMLElement | null): void {
    if (element === null) return;
    links.add(element);
    notifyIndicators();
  }

  function unregisterLink(element: HTMLElement | null): void {
    if (element === null) return;
    links.delete(element);
    notifyIndicators();
  }

  function registerIndicator(update: () => void): () => void {
    indicatorUpdaters.add(update);
    return () => {
      indicatorUpdaters.delete(update);
    };
  }

  function onContentExitComplete(): void {
    if (!hasViewport.value && value.value === null) {
      commitOpenChangeComplete(false);
    }
  }

  function onViewportExitComplete(): void {
    viewportPresent.value = false;
    actor.send({ type: "VIEWPORT_EXIT_COMPLETE" });
    commitOpenChangeComplete(false);
  }

  function isContentInViewport(key: string, contentPresent: boolean): boolean {
    if (!mounted.value || viewportEl.value === null) return false;
    if (!viewportPresent.value && value.value !== key) return false;
    return (
      value.value === key ||
      contentPresent ||
      (value.value === null && active.value === key && viewportPresent.value)
    );
  }

  function contentMotion(key: string): NavigationMenuMotion | undefined {
    return motionOf(key, { value: value.value, previous: previous.value, forward: forward.value });
  }

  function defaultPlacement(override?: PlacementOptions): PlacementOptions {
    const rtl = isRightToLeft(rootEl.value);
    const defaultSide = orientation.value === "vertical" ? (rtl ? "left" : "right") : "bottom";
    return {
      side: defaultSide,
      align: "start",
      offset: 4,
      ...override,
    };
  }

  function activeTriggerElement(): HTMLElement | null {
    return triggerOf(value.value ?? active.value);
  }

  function relocateSwitchingFocus(next: string): void {
    if (outgoing.value !== null && outgoing.value !== next) {
      relocatePanelFocus(outgoing.value, next);
    }
    if (previous.value !== null && previous.value !== next && previous.value !== outgoing.value) {
      relocatePanelFocus(previous.value, next);
    }
  }

  watch([switching, value], ([isSwitching, next]) => {
    if (!isSwitching || next === null) return;
    relocateSwitchingFocus(next);
  });

  watch(
    [switching, value, contentRevision],
    ([isSwitching, next]) => {
      if (!isSwitching || next === null) return;
      void nextTick(() => {
        if (value.value !== next) return;
        relocateSwitchingFocus(next);
      });
    },
    { flush: "post" },
  );

  watch(
    [value, pendingFocus, contentRevision, viewportPresent],
    ([openKey, targetKey]) => {
      if (targetKey === null || openKey !== targetKey) return;
      void nextTick(() => {
        if (pendingFocus.value !== targetKey || value.value !== targetKey) return;
        const el = contentOf(targetKey);
        if (el === null || el.hidden) return;
        actor.send({ type: "FULFILL_PENDING_FOCUS" });
        tabbables(el)[0]?.focus({ preventScroll: true });
      });
    },
    { flush: "post" },
  );

  watch(
    () => options.modelValue(),
    (next) => {
      if (next === undefined || next === value.value) return;
      const wasClosed = value.value === null;
      actor.send({
        type: "SYNC_VALUE",
        value: next,
        order: orderedTriggerKeys(),
      });
      if (next === null) {
        syncHoverClosed();
        safeArea.stop();
      } else if (actor.getSnapshot().context.opener !== "hover") {
        syncHoverExternalOpen();
      }
      if (wasClosed && next !== null) {
        void nextTick(() => commitOpenChangeComplete(true));
      }
    },
    { flush: "sync" },
  );

  watch(value, (next) => {
    if (next !== null) viewportPresent.value = true;
    notifyIndicators();
    if (next !== null) {
      void nextTick(() => {
        const el = contentOf(next);
        if (el !== null) viewportSize.measure(el);
      });
    }
  });

  if (options.parent !== undefined) {
    const parent = options.parent;
    watch(
      () => parent.value(),
      (parentValue) => {
        if (parentValue !== parent.item && value.value !== null) {
          closeMenu("parent-close", undefined, false);
        }
      },
      { flush: "sync" },
    );
  }

  watch(
    open,
    (isOpen) => {
      if (typeof document === "undefined") return;
      if (isOpen) {
        document.addEventListener("pointerdown", onDocumentPointerDown, true);
        document.addEventListener("keydown", onDocumentKeydown);
      } else {
        document.removeEventListener("pointerdown", onDocumentPointerDown, true);
        document.removeEventListener("keydown", onDocumentKeydown);
      }
    },
    { immediate: true },
  );

  onMounted(() => {
    mounted.value = true;
    notifyIndicators();
  });

  onBeforeUnmount(() => {
    if (typeof document !== "undefined") {
      document.removeEventListener("pointerdown", onDocumentPointerDown, true);
      document.removeEventListener("keydown", onDocumentKeydown);
    }
    safeArea.stop();
    hoverIntent.dispose();
    viewportSize.disconnect();
  });

  return {
    id: options.id,
    value,
    open,
    orientation,
    nested,
    rootEl,
    listEl,
    viewportEl,
    viewportPresent,
    hasViewport,
    presentContents,
    viewportSize,
    triggerId,
    contentId,
    viewportId,
    triggerOf,
    activeTriggerElement,
    topLevelItems,
    contentMotion,
    isContentInViewport,
    defaultPlacement,
    registerTrigger,
    registerContent,
    setContentPresent,
    registerLink,
    unregisterLink,
    registerIndicator,
    openItem,
    closeForLink,
    onTriggerPointerEnter,
    onTriggerPointerMove,
    onTriggerPointerLeave,
    onSurfacePointerEnter,
    onSurfacePointerLeave,
    onTriggerPress,
    onTriggerKeydown,
    onListKeydown,
    onSurfaceKeydown,
    onRootKeydown,
    onFocusOut,
    onLinkClick,
    onContentExitComplete,
    onViewportExitComplete,
  };
}
