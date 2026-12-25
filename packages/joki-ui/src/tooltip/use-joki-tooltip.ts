/* Tooltip behavior: hover and focus delays, shared warm group, top-layer placement,
   label vs description ARIA wiring, Escape dismissal without moving focus, touch filtering,
   controlled open with polite screen-reader announcement, and disabled trigger warning.

   The design follows ui-sdk's Tooltip (https://github.com/vercel-labs/ui,
   packages/core/src/components/tooltip/tooltip.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef } from "@xstate/vue";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  toValue,
  useId,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from "vue";
import { announce } from "../shared/announce.js";
import {
  createHoverIntent,
  defaultHoverWarmGroup,
  TOOLTIP_HOVER_PRESET,
  type HoverWarmGroup,
} from "../shared/hover-intent.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import type { PlacementOptions } from "../shared/placement.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer, promoteToTopLayer } from "../shared/top-layer.js";
import { useAnchoredPlacement } from "../shared/use-anchored-placement.js";
import { tooltipInteractionMachine } from "./tooltip-machine.js";

export type TooltipType = "label" | "description";

export interface JokiTooltipOptions {
  readonly open: Ref<boolean>;
  readonly trigger: MaybeRefOrGetter<HTMLElement | null>;
  readonly panel: MaybeRefOrGetter<HTMLElement | null>;
  readonly panelId?: string;
  readonly type?: MaybeRefOrGetter<TooltipType | undefined>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions | undefined>;
  readonly openDelay?: MaybeRefOrGetter<number | undefined>;
  readonly closeDelay?: MaybeRefOrGetter<number | undefined>;
  readonly focusDelay?: MaybeRefOrGetter<number | undefined>;
  readonly disabled?: MaybeRefOrGetter<boolean | undefined>;
  readonly closeOnPress?: MaybeRefOrGetter<boolean | undefined>;
  readonly warmGroup?: HoverWarmGroup | null | undefined;
}

const HIDDEN_TEXT_TAGS = new Set(["STYLE", "SCRIPT", "NOSCRIPT"]);

function isHiddenFromAssistiveTech(el: Element): boolean {
  return (
    HIDDEN_TEXT_TAGS.has(el.tagName) ||
    el.hasAttribute("hidden") ||
    el.getAttribute("aria-hidden") === "true"
  );
}

function collectSpokenText(el: Element): string {
  const parts: string[] = [];
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.nodeValue ?? "";
      if (value.trim() !== "") parts.push(value);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const child = node as Element;
      if (isHiddenFromAssistiveTech(child)) continue;
      const ariaLabel = child.getAttribute("aria-label")?.trim();
      if (ariaLabel) {
        parts.push(ariaLabel);
      } else {
        const inner = collectSpokenText(child);
        if (inner !== "") parts.push(inner);
      }
    }
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function readSpokenText(el: HTMLElement): string {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  return collectSpokenText(el);
}

function hasOwnName(el: HTMLElement, contentId: string): boolean {
  if (el.getAttribute("aria-label")?.trim()) return true;
  const labelledBy = (el.getAttribute("aria-labelledby") ?? "")
    .split(/\s+/)
    .filter((id) => id !== "" && id !== contentId);
  if (labelledBy.length > 0) return true;
  if (el.getAttribute("title")?.trim()) return true;
  if (collectSpokenText(el) !== "") return true;
  if (el.querySelector("img[alt]:not([alt=''])") !== null) return true;
  return false;
}

export function useJokiTooltip(options: JokiTooltipOptions) {
  const panelId = options.panelId ?? `joki-tooltip-${useId()}`;
  const isDisabled = (): boolean => toValue(options.disabled) === true;
  const isCloseOnPress = (): boolean => toValue(options.closeOnPress) !== false;
  const effectiveOpen = computed(() => options.open.value && !isDisabled());

  const inferredType = shallowRef<TooltipType>("description");
  const resolvedType = computed<TooltipType>(() => toValue(options.type) ?? inferredType.value);
  const instant = shallowRef(false);

  let mounted = false;
  let disposed = false;
  let warnedDisabledTrigger = false;

  const hoverIntent = createHoverIntent({
    preset: "tooltip",
    openDelay: () => toValue(options.openDelay) ?? TOOLTIP_HOVER_PRESET.openDelay,
    closeDelay: () => toValue(options.closeDelay) ?? TOOLTIP_HOVER_PRESET.closeDelay,
    focusDelay: () => toValue(options.focusDelay) ?? TOOLTIP_HOVER_PRESET.focusDelay,
    warmGroup: options.warmGroup === undefined ? defaultHoverWarmGroup : options.warmGroup,
    disabled: isDisabled,
    trigger: () => toValue(options.trigger),
    content: () => toValue(options.panel),
    onOpen(details) {
      instant.value = details.instant;
      options.open.value = true;
    },
    onClose() {
      options.open.value = false;
    },
  });

  function closeIntent(): void {
    if (hoverIntent.state === "opening") hoverIntent.clear();
    else if (hoverIntent.isOpen) hoverIntent.close();
  }

  function dismiss(): void {
    closeIntent();
    if (options.open.value) {
      options.open.value = false;
    }
  }

  const interaction = useActorRef(tooltipInteractionMachine, {
    input: {
      onEnterTrigger: (event) => {
        if (hoverIntent.state !== "open") hoverIntent.enterTrigger(event);
      },
      onLeaveTrigger: (event) => {
        if (hoverIntent.state !== "idle") hoverIntent.leaveTrigger(event);
      },
      onFocusTrigger: () => hoverIntent.focus(),
      onBlurTrigger: (event) => {
        if (hoverIntent.state !== "idle") hoverIntent.blur(event);
      },
      onPressClose: () => dismiss(),
      onWindowBlurClose: () => dismiss(),
    },
  });

  type InteractionEvent = Parameters<typeof interaction.send>[0];
  function sendInteraction(event: InteractionEvent): void {
    if (disposed || interaction.getSnapshot().status !== "active") return;
    interaction.send(event);
  }

  const presence = usePresence({
    open: effectiveOpen,
    element: () => toValue(options.panel),
    onExitComplete: () => {
      instant.value = false;
      const el = toValue(options.panel);
      if (el !== null) leaveTopLayer(el);
    },
  });

  useAnchoredPlacement(
    () => toValue(options.trigger),
    () => toValue(options.panel),
    () => presence.present.value,
    () => ({ side: "top", offset: 4, ...toValue(options.placement) }),
    `--${panelId.replace(/[^\w-]/g, "-")}-anchor`,
  );

  function onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (!effectiveOpen.value) return;
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  }

  function onWindowBlur(): void {
    const triggerEl = toValue(options.trigger);
    if (triggerEl !== null && triggerEl.ownerDocument.activeElement === triggerEl) {
      sendInteraction({ type: "WINDOW_BLUR" });
      return;
    }
    if (effectiveOpen.value) dismiss();
  }

  function setEscapeListener(active: boolean): void {
    if (typeof document === "undefined") return;
    if (active) document.addEventListener("keydown", onDocumentKeydown, true);
    else document.removeEventListener("keydown", onDocumentKeydown, true);
  }

  watch(
    effectiveOpen,
    (isOpen) => {
      setEscapeListener(isOpen);
      if (isOpen) {
        if (hoverIntent.isOpen) return;
        instant.value = false;
        hoverIntent.syncOpen(true);
      } else if (hoverIntent.state !== "idle") {
        hoverIntent.syncOpen(false);
      }
    },
    { flush: "sync" },
  );

  watch(
    effectiveOpen,
    (isOpen, _wasOpen, onCleanup) => {
      if (!isOpen || !mounted || hoverIntent.opener !== "external") return;
      let cancelled = false;
      let cancelAnnounce: (() => void) | undefined;
      onCleanup(() => {
        cancelled = true;
        cancelAnnounce?.();
      });
      void nextTick(() => {
        if (cancelled || !effectiveOpen.value) return;
        const panelEl = toValue(options.panel);
        if (panelEl === null) return;
        const text = readSpokenText(panelEl);
        if (text !== "") {
          cancelAnnounce = announce(text, { priority: "polite", doc: panelEl.ownerDocument });
        }
      });
    },
    { flush: "post" },
  );

  watch(isDisabled, (disabledNow) => {
    if (disabledNow && options.open.value) dismiss();
  });

  watch(
    [() => toValue(options.panel), () => presence.present.value],
    ([el, isPresent]) => {
      if (el === null) return;
      if (isPresent) promoteToTopLayer(el);
      else leaveTopLayer(el);
    },
    { flush: "post", immediate: true },
  );

  function inspectTrigger(el: HTMLElement | null): void {
    if (el === null) return;
    if (toValue(options.type) === undefined) {
      inferredType.value = hasOwnName(el, panelId) ? "description" : "label";
    }
    if (import.meta.env?.DEV && !warnedDisabledTrigger && el.matches(":disabled")) {
      warnedDisabledTrigger = true;
      console.warn(
        '[joki-ui] JokiTooltipTrigger is a disabled button, which keyboard users cannot focus so they never see its tooltip. Use aria-disabled="true" and ignore its presses instead.',
      );
    }
  }

  onMounted(() => {
    mounted = true;
    if (effectiveOpen.value) {
      hoverIntent.syncOpen(true);
      setEscapeListener(true);
    }
    inspectTrigger(toValue(options.trigger));
    if (typeof window !== "undefined") {
      window.addEventListener("blur", onWindowBlur);
    }
  });

  onBeforeUnmount(() => {
    disposed = true;
    setEscapeListener(false);
    if (typeof window !== "undefined") {
      window.removeEventListener("blur", onWindowBlur);
    }
    const panelEl = toValue(options.panel);
    if (panelEl !== null) leaveTopLayer(panelEl);
    hoverIntent.dispose();
  });

  const trigger = computed(() => ({
    "aria-labelledby": resolvedType.value === "label" ? panelId : undefined,
    "aria-describedby": resolvedType.value === "description" ? panelId : undefined,
    "data-state": effectiveOpen.value ? ("open" as const) : ("closed" as const),
    onPointerenter: (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      sendInteraction({ type: "TRIGGER_ENTER", event });
    },
    onPointerleave: (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      sendInteraction({ type: "TRIGGER_LEAVE", event });
    },
    onPointerdown: (event: PointerEvent) => {
      sendInteraction({
        type: "POINTER_DOWN",
        closeOnPress: isCloseOnPress(),
        touch: event.pointerType === "touch",
      });
    },
    onPointerup: () => {
      sendInteraction({ type: "POINTER_UP" });
    },
    onPointercancel: () => {
      sendInteraction({ type: "POINTER_CANCEL" });
    },
    onClick: () => {
      sendInteraction({ type: "TRIGGER_CLICK", closeOnPress: isCloseOnPress() });
    },
    onFocus: () => {
      sendInteraction({ type: "TRIGGER_FOCUS" });
    },
    onBlur: (event: FocusEvent) => {
      sendInteraction({ type: "TRIGGER_BLUR", event });
    },
    onKeydown: (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) {
        sendInteraction({ type: "KEYDOWN" });
      }
    },
  }));

  const content = computed(() => ({
    id: panelId,
    role: "tooltip" as const,
    popover: "manual" as const,
    "data-joki-panel": "",
    "data-state": presence.state.value,
    "data-instant": instant.value ? "" : undefined,
    hidden: presence.present.value ? undefined : "",
    style: presence.present.value ? undefined : ({ display: "none" } as const),
    onPointerenter: (event: PointerEvent) => {
      if (hoverIntent.state === "bridging" || hoverIntent.state === "closing") {
        hoverIntent.enterContent(event);
      }
    },
    onPointerleave: (event: PointerEvent) => {
      if (hoverIntent.state === "open") hoverIntent.leaveContent(event);
    },
  }));

  return {
    panelId,
    open: effectiveOpen,
    present: presence.present,
    instant,
    resolvedType,
    dismiss,
    inspectTrigger,
    get trigger() {
      return trigger.value;
    },
    get content() {
      return content.value;
    },
  };
}
