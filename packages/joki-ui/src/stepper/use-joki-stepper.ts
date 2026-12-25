/* Stepper: ordered multi-step flow with step statuses, linear/non-linear reachability,
   roving arrow-key navigation across all step triggers, panels, and previous/next controls.

   The behavior, reachability rule, removed-step recovery, and SSR rendering follow the design
   of ui-sdk's stepper primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/stepper/stepper.ts, @ui-sdk/core@0.1.0-beta.26).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import {
  computed,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  shallowRef,
  watch,
  type ShallowRef,
} from "vue";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft, rovingStep, rovingTarget } from "../shared/roving-focus.js";
import {
  attachStepperController,
  type RegisteredStepperItem,
  type StepperChangeDetails,
  type StepperChangeOptions,
  type StepperController,
  type StepperFamily,
  type StepperOrientation,
  type StepperStatus,
  type StepperValueChangeReason,
} from "./stepper-context.js";
import { stepperMachine } from "./stepper-machine.js";

export interface UseJokiStepperOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly modelValue: () => string | null | undefined;
  readonly defaultValue: () => string | null;
  readonly orientation: () => StepperOrientation;
  readonly linear: () => boolean;
  readonly loop: () => boolean;
  readonly controller: () => StepperController | undefined;
  readonly onUpdateModelValue: (value: string | null) => void;
  readonly onValueChange: (value: string | null, details: StepperChangeDetails) => void;
}

const BUTTON_HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

function idPart(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, (character) => `_${character.codePointAt(0)!.toString(16)}`);
}

function compareByDocumentOrder(a: RegisteredStepperItem, b: RegisteredStepperItem): number {
  const elA = a.element.value;
  const elB = b.element.value;
  if (elA === elB) return 0;
  if (elA === null) return 1;
  if (elB === null) return -1;
  const pos = elA.compareDocumentPosition(elB);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

function hasExplicitLabel(attrs: Record<string, unknown>): boolean {
  const label = attrs["aria-label"];
  const labelledBy = attrs["aria-labelledby"];
  return (
    (typeof label === "string" && label.trim().length > 0) ||
    (typeof labelledBy === "string" && labelledBy.trim().length > 0)
  );
}

export function buildStepperButtonBindings(options: {
  readonly tag: string;
  readonly disabled: boolean;
  readonly attrs: Record<string, unknown>;
  readonly element: Readonly<ShallowRef<HTMLElement | null>>;
  readonly extra?: Record<string, unknown>;
  readonly onPress: (event: MouseEvent) => void;
  readonly onKeydown?: (event: KeyboardEvent) => void;
}): Record<string, unknown> {
  const isButton = options.tag.toLowerCase() === "button";
  const base: Record<string, unknown> = {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    tabindex: isButton ? undefined : 0,
    "aria-disabled": options.disabled ? "true" : undefined,
    "data-disabled": options.disabled ? "" : undefined,
    ...options.extra,
    onClick: (event: MouseEvent) => {
      if (options.disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      callEventHandler(options.attrs.onClick, event);
      if (event.defaultPrevented) return;
      options.onPress(event);
    },
    onKeydown: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      callEventHandler(options.attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      options.onKeydown?.(event);
      if (event.defaultPrevented) return;
      if (options.disabled) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
        }
        return;
      }
      if (!isButton && event.target === event.currentTarget) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) options.element.value?.click();
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
        }
      }
    },
    onKeyup: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      callEventHandler(options.attrs.onKeyup, event);
      if (event.defaultPrevented) return;
      if (options.disabled) {
        if (event.key === " ") {
          event.preventDefault();
        }
        return;
      }
      if (!isButton && event.target === event.currentTarget && event.key === " ") {
        options.element.value?.click();
      }
    },
  };
  return mergeProps(base, omitAttrs(options.attrs, BUTTON_HANDLED_ATTRS));
}

export function resolveLabelledBy(
  attrs: Record<string, unknown>,
  mounted: boolean,
  hasTitle: boolean,
  titleId: string,
): string | undefined {
  if (hasExplicitLabel(attrs)) return undefined;
  if (!mounted) return titleId;
  return hasTitle ? titleId : undefined;
}

export function useJokiStepper(options: UseJokiStepperOptions) {
  const controlled = () => options.modelValue() !== undefined;
  const initialValue = options.modelValue() !== undefined ? options.modelValue()! : options.defaultValue();

  const actor = useActorRef(stepperMachine, { input: { initialValue } });
  const chosen = useSelector(actor, (snapshot) => snapshot.context.chosen);
  const standIn = useSelector(actor, (snapshot) => snapshot.context.standIn);
  const focused = useSelector(actor, (snapshot) => snapshot.context.focused);
  const mounted = useSelector(actor, (snapshot) => !snapshot.matches("registering"));

  const items = shallowRef<readonly RegisteredStepperItem[]>([]);
  const triggers = new Map<string, Readonly<ShallowRef<HTMLElement | null>>>();
  const titleCounts = new Map<string, number>();
  const descriptionCounts = new Map<string, number>();
  const partsVersion = shallowRef(0);
  const domOrderVersion = shallowRef(0);

  let disposed = false;
  let previousKeys: readonly string[] = [];

  onBeforeUnmount(() => {
    disposed = true;
  });

  watch(
    options.modelValue,
    (value) => {
      if (value !== undefined) {
        actor.send({ type: "SYNC_VALUE", value });
      }
    },
    { flush: "sync" },
  );

  const orientation = (): StepperOrientation =>
    options.orientation() === "vertical" ? "vertical" : "horizontal";

  const orderedItems = computed<readonly RegisteredStepperItem[]>(() => {
    void domOrderVersion.value;
    const all = items.value;
    if (!mounted.value || all.length <= 1) return all;
    return [...all].sort(compareByDocumentOrder);
  });

  const itemMap = computed<ReadonlyMap<string, RegisteredStepperItem>>(() => {
    const map = new Map<string, RegisteredStepperItem>();
    for (const entry of orderedItems.value) {
      map.set(entry.value, entry);
    }
    return map;
  });

  const keys = computed<readonly string[]>(() => orderedItems.value.map((entry) => entry.value));

  function rawValue(): string | null {
    const external = options.modelValue();
    return external !== undefined ? external : chosen.value;
  }

  function isItemDisabled(value: string): boolean {
    return itemMap.value.get(value)?.disabled() ?? false;
  }

  function isItemCompleted(value: string): boolean {
    return itemMap.value.get(value)?.completed() ?? false;
  }

  function currentValue(): string | null {
    const value = rawValue();
    const order = keys.value;
    if (value !== null && (!mounted.value || order.includes(value))) {
      return value;
    }
    const fallback = standIn.value;
    if (value !== null && fallback !== null && order.includes(fallback)) {
      return fallback;
    }
    return order[0] ?? null;
  }

  function statusOf(value: string): StepperStatus {
    const current = currentValue();
    if (value === current) return "current";
    if (isItemCompleted(value)) return "complete";
    const order = keys.value;
    const now = current === null ? -1 : order.indexOf(current);
    if (now === -1) {
      return mounted.value ? "upcoming" : "complete";
    }
    const at = order.indexOf(value);
    return at !== -1 && at < now ? "complete" : "upcoming";
  }

  function isReachable(value: string): boolean {
    if (isItemDisabled(value)) return false;
    if (!options.linear()) return true;
    const order = keys.value;
    const current = currentValue();
    const now = current === null ? -1 : order.indexOf(current);
    if (now === -1) {
      return !mounted.value;
    }
    const at = order.indexOf(value);
    if (at === -1) return false;
    if (at <= now + 1) return true;
    for (let index = now + 1; index < at; index++) {
      const step = order[index]!;
      if (!isItemDisabled(step) && !isItemCompleted(step)) return false;
    }
    return true;
  }

  function stepFrom(by: 1 | -1): string | null {
    const order = keys.value;
    const current = currentValue();
    const now = current === null ? -1 : order.indexOf(current);
    if (now === -1) return null;
    for (let at = now + by; at >= 0 && at < order.length; at += by) {
      const candidate = order[at]!;
      if (!isItemDisabled(candidate)) return candidate;
    }
    return null;
  }

  function emitChange(
    nextValue: string | null,
    reason: StepperValueChangeReason,
    event?: Event,
  ): boolean {
    let canceled = false;
    const details: StepperChangeDetails = {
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
    if (!controlled()) {
      actor.send({ type: "SELECT", value: nextValue });
    }
    options.onUpdateModelValue(nextValue);
    return true;
  }

  function setValue(value: string, changeOptions: StepperChangeOptions = {}): boolean {
    const order = keys.value;
    const current = currentValue();
    if (
      typeof value !== "string" ||
      value === current ||
      (order.length > 0 && !order.includes(value)) ||
      !isReachable(value)
    ) {
      return false;
    }
    return emitChange(value, changeOptions.reason ?? "imperative", changeOptions.event);
  }

  function step(by: 1 | -1, changeOptions: StepperChangeOptions = {}): boolean {
    const target = stepFrom(by);
    return target !== null && setValue(target, changeOptions);
  }

  function tabStopValue(): string | null {
    const order = keys.value;
    const current = currentValue();
    if (!mounted.value) return current;
    if (order.length === 0) return null;
    const focusedKey = focused.value;
    if (focusedKey !== null && order.includes(focusedKey)) {
      return focusedKey;
    }
    if (current !== null && order.includes(current)) {
      return current;
    }
    return order[0] ?? null;
  }

  function isTabStop(value: string): boolean {
    return tabStopValue() === value;
  }

  function focus(): void {
    const stop = tabStopValue();
    if (stop === null) return;
    triggers.get(stop)?.value?.focus({ preventScroll: true });
  }

  function triggerElements(): HTMLElement[] {
    const result: HTMLElement[] = [];
    for (const key of keys.value) {
      const el = triggers.get(key)?.value;
      if (el !== null && el !== undefined) result.push(el);
    }
    return result;
  }

  function onTriggerKeydown(event: KeyboardEvent, el: HTMLElement | null): void {
    if (
      event.defaultPrevented ||
      isInputMethodKeydown(event) ||
      el === null ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const move = rovingStep(event.key, orientation(), isRightToLeft(el));
    if (move === undefined) return;
    event.preventDefault();
    rovingTarget(triggerElements(), el, move, options.loop())?.focus({ preventScroll: true });
  }

  function onTriggerFocus(value: string): void {
    if (disposed) return;
    actor.send({ type: "FOCUS", value });
  }

  function onTriggerFocusout(event: FocusEvent): void {
    if (disposed) return;
    const next = event.relatedTarget;
    if (next instanceof HTMLElement && triggerElements().includes(next)) {
      return;
    }
    actor.send({ type: "LEAVE" });
  }

  function pressTrigger(value: string, el: HTMLElement | null, event: Event): void {
    if (!isReachable(value)) return;
    // Safari doesn't focus buttons on click, so arrow keys would go nowhere.
    if (el !== null && typeof document !== "undefined" && document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    setValue(value, { reason: "item-press", event });
  }

  function registerCounter(map: Map<string, number>, value: string): void {
    map.set(value, (map.get(value) ?? 0) + 1);
    partsVersion.value += 1;
    onScopeDispose(() => {
      const next = (map.get(value) ?? 1) - 1;
      if (next <= 0) map.delete(value);
      else map.set(value, next);
      partsVersion.value += 1;
    });
  }

  function registerItem(entry: RegisteredStepperItem): void {
    items.value = [...items.value, entry];
    onScopeDispose(() => {
      items.value = items.value.filter((other) => other !== entry);
    });
  }

  function registerTrigger(value: string, element: Readonly<ShallowRef<HTMLElement | null>>): void {
    triggers.set(value, element);
    onScopeDispose(() => {
      if (triggers.get(value) === element) triggers.delete(value);
    });
  }

  watch(
    keys,
    (after) => {
      const before = previousKeys;
      previousKeys = after;
      if (!mounted.value || disposed) return;
      const active = rawValue();
      const at = active === null ? -1 : before.indexOf(active);
      if (at !== -1 && !after.includes(active!)) {
        const replacement =
          before
            .slice(0, at)
            .reverse()
            .find((key) => after.includes(key) && !isItemDisabled(key)) ??
          after.find((key) => !isItemDisabled(key)) ??
          null;
        actor.send({ type: "SET_STAND_IN", value: replacement });
        if (!controlled()) {
          emitChange(replacement, "item-removed");
        }
      }
    },
    { flush: "post" },
  );

  onMounted(() => {
    previousKeys = keys.value;
    actor.send({ type: "MOUNT" });

    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      for (const [value, elRef] of triggers) {
        if (elRef.value === document.activeElement) {
          actor.send({ type: "FOCUS", value });
          break;
        }
      }
    }

    const rootEl = options.root.value;
    if (rootEl === null || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver((records) => {
      const elements = new Set<Element>();
      for (const entry of items.value) {
        if (entry.element.value !== null) elements.add(entry.element.value);
      }
      if (elements.size === 0) return;
      const matches = (nodes: NodeList) => {
        for (const node of nodes) {
          if (!(node instanceof Element)) continue;
          if (elements.has(node)) return true;
          for (const el of elements) {
            if (node.contains(el)) return true;
          }
        }
        return false;
      };
      if (records.some((record) => matches(record.addedNodes) || matches(record.removedNodes))) {
        domOrderVersion.value += 1;
      }
    });
    observer.observe(rootEl, { childList: true, subtree: true });
    onScopeDispose(() => observer.disconnect());
  });

  const triggerId = (value: string) => `${options.id}-trigger-${idPart(value)}`;
  const titleId = (value: string) => `${options.id}-title-${idPart(value)}`;
  const descriptionId = (value: string) => `${options.id}-description-${idPart(value)}`;
  const panelId = (value: string) => `${options.id}-panel-${idPart(value)}`;

  const hasNext = () => stepFrom(1) !== null;
  const hasPrevious = () => stepFrom(-1) !== null;

  const family: StepperFamily = {
    id: options.id,
    mounted: () => mounted.value,
    orientation,
    current: currentValue,
    hasNext,
    hasPrevious,
    statusOf,
    isReachable,
    isTabStop,
    hasTitle: (value) => {
      void partsVersion.value;
      return (titleCounts.get(value) ?? 0) > 0;
    },
    hasDescription: (value) => {
      void partsVersion.value;
      return (descriptionCounts.get(value) ?? 0) > 0;
    },
    triggerId,
    titleId,
    descriptionId,
    panelId,
    registerItem,
    registerTrigger,
    registerTitle: (value) => registerCounter(titleCounts, value),
    registerDescription: (value) => registerCounter(descriptionCounts, value),
    onTriggerFocus,
    onTriggerFocusout,
    onTriggerKeydown,
    pressTrigger,
    pressPrevious: (event) => {
      step(-1, { reason: "previous-press", event });
    },
    pressNext: (event) => {
      step(1, { reason: "next-press", event });
    },
    getValue: currentValue,
    setValue,
    next: (changeOptions) => step(1, changeOptions),
    previous: (changeOptions) => step(-1, changeOptions),
    focus,
  };

  let detachController: (() => void) | undefined;
  watch(
    options.controller,
    (controller) => {
      detachController?.();
      detachController = controller ? attachStepperController(controller, family) : undefined;
    },
    { immediate: true, flush: "sync" },
  );
  onScopeDispose(() => {
    detachController?.();
    detachController = undefined;
  });

  return family;
}
