// Core state, focus preservation, and link/button interaction logic for JokiPagination.
//
// Designed from Vercel's ui-sdk pagination primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/pagination/pagination.ts and
// packages/core/src/foundation/platform/button.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { computed, mergeProps, onBeforeUnmount, shallowRef, type ComputedRef, type ShallowRef } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import {
  createPageChangeDetails,
  PAGINATION,
  type PaginationFamily,
  type PaginationPageChangeDetails,
  type PaginationPageChangeReason,
  type PaginationStep,
  type PaginationStepState,
} from "./pagination-context.js";
import { clampPage, pageCountOf, paginationRange, type PaginationRangeItem } from "./pagination-range.js";

export interface UseJokiPaginationOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly page: () => number | undefined;
  readonly modelValue: () => number | undefined;
  readonly defaultPage: () => number;
  readonly pageCount: () => number | undefined;
  readonly total: () => number | undefined;
  readonly pageSize: () => number;
  readonly siblingCount: () => number;
  readonly boundaryCount: () => number;
  readonly getHref: () => ((page: number) => string) | undefined;
  readonly disabled: () => boolean;
  readonly onUpdatePage: (page: number) => void;
  readonly onPageChange: (page: number, details: PaginationPageChangeDetails) => void;
}

export interface PaginationChangeOptions {
  readonly reason?: PaginationPageChangeReason | undefined;
  readonly event?: Event | undefined;
}

interface HeldStep {
  readonly step: PaginationStep;
  readonly page: number;
}

interface RegisteredLink {
  readonly page: () => number;
  readonly el: () => HTMLElement | null;
}

export const CONTROL_HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

function opensElsewhere(event: Event | undefined, el: HTMLElement | null): boolean {
  if (!event || !el || !(event instanceof MouseEvent) || !el.matches("a[href]")) {
    return false;
  }
  const target = el.getAttribute("target");
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0 ||
    el.hasAttribute("download") ||
    (target !== null && target !== "" && target !== "_self")
  );
}

export function buildPaginationControlBindings(options: {
  readonly tag: string;
  readonly hasHref: boolean;
  readonly href: string | undefined;
  readonly disabled: boolean;
  readonly current?: boolean;
  readonly attrs: Record<string, unknown>;
  readonly element: Readonly<ShallowRef<HTMLElement | null>>;
  readonly onPress: (event: MouseEvent, el: HTMLElement | null) => void;
}): Record<string, unknown> {
  const lower = options.tag.toLowerCase();
  const isButton = lower === "button";
  const isAnchor = lower === "a";
  const isLinkMode = options.hasHref;
  const isCustomElement = !isButton && !isAnchor;

  const role = isLinkMode
    ? options.disabled || isCustomElement
      ? "link"
      : undefined
    : isButton
      ? undefined
      : "button";

  const tabindex = isLinkMode
    ? options.disabled
      ? -1
      : isCustomElement
        ? 0
        : undefined
    : isCustomElement
      ? 0
      : undefined;

  const base: Record<string, unknown> = {
    type: isButton ? "button" : undefined,
    href: isLinkMode && !options.disabled ? options.href : undefined,
    role,
    tabindex,
    "aria-current": options.current ? "page" : undefined,
    "data-current": options.current ? "" : undefined,
    "aria-disabled": options.disabled ? "true" : undefined,
    "data-disabled": options.disabled ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (options.disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      callEventHandler(options.attrs.onClick, event);
      options.onPress(event, options.element.value);
    },
    onKeydown: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (options.disabled) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          return;
        }
        callEventHandler(options.attrs.onKeydown, event);
        return;
      }
      callEventHandler(options.attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      if (isCustomElement && event.target === event.currentTarget) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) options.element.value?.click();
          return;
        }
        if (!isLinkMode && event.key === " ") {
          event.preventDefault();
        }
      }
    },
    onKeyup: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (options.disabled) {
        if (event.key === " ") {
          event.preventDefault();
          return;
        }
        callEventHandler(options.attrs.onKeyup, event);
        return;
      }
      callEventHandler(options.attrs.onKeyup, event);
      if (
        !event.defaultPrevented &&
        isCustomElement &&
        !isLinkMode &&
        event.target === event.currentTarget &&
        event.key === " "
      ) {
        options.element.value?.click();
      }
    },
  };

  return mergeProps(base, omitAttrs(options.attrs, CONTROL_HANDLED_ATTRS));
}

export function usePaginationStep(
  step: PaginationStep,
  partName: string,
  asProp: () => string | undefined,
  attrs: Record<string, unknown>,
  control: Readonly<ShallowRef<HTMLElement | null>>,
): {
  readonly tag: ComputedRef<string>;
  readonly state: ComputedRef<PaginationStepState>;
  readonly bindings: ComputedRef<Record<string, unknown>>;
} {
  const pagination = useFamily(PAGINATION, partName, "JokiPagination");
  const unregister = pagination.registerStep(step, () => control.value);
  onBeforeUnmount(unregister);

  const tag = computed<string>(() => asProp() ?? (pagination.hasHref.value ? "a" : "button"));
  const state = computed<PaginationStepState>(() => pagination.stepState(step));
  const bindings = computed<Record<string, unknown>>(() => {
    const currentStep = state.value;
    const getHref = pagination.getHref();
    return buildPaginationControlBindings({
      tag: tag.value,
      hasHref: pagination.hasHref.value,
      href: getHref?.(currentStep.page),
      disabled: currentStep.disabled,
      attrs,
      element: control,
      onPress: (event, el) => pagination.pressStep(step, event, el),
    });
  });

  return { tag, state, bindings };
}

export function useJokiPagination(options: UseJokiPaginationOptions): {
  readonly family: PaginationFamily;
  readonly page: ComputedRef<number>;
  readonly pageCount: ComputedRef<number>;
  readonly pageSize: ComputedRef<number>;
  readonly items: ComputedRef<readonly PaginationRangeItem[]>;
  readonly disabled: ComputedRef<boolean>;
  readonly getPage: () => number;
  readonly getPageCount: () => number;
  readonly setPage: (page: number, changeOptions?: PaginationChangeOptions) => boolean;
  readonly next: (changeOptions?: PaginationChangeOptions) => boolean;
  readonly previous: (changeOptions?: PaginationChangeOptions) => boolean;
  readonly first: (changeOptions?: PaginationChangeOptions) => boolean;
  readonly last: (changeOptions?: PaginationChangeOptions) => boolean;
} {
  const internalPage = shallowRef(options.defaultPage());
  const held = shallowRef<HeldStep | null>(null);
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let focusFrame: number | undefined;

  const links = new Map<string, RegisteredLink>();
  const steps = new Map<PaginationStep, () => HTMLElement | null>();

  function clearHold(): void {
    if (holdTimer !== undefined) {
      clearTimeout(holdTimer);
      holdTimer = undefined;
    }
    if (held.value !== null) {
      held.value = null;
    }
  }

  function clearFocusFrame(): void {
    if (focusFrame !== undefined && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(focusFrame);
    }
    focusFrame = undefined;
  }

  onBeforeUnmount(() => {
    clearHold();
    clearFocusFrame();
    links.clear();
    steps.clear();
  });

  const controlledPage = computed<number | undefined>(() => {
    const explicit = options.page();
    return explicit !== undefined ? explicit : options.modelValue();
  });

  const pageSize = computed<number>(() => {
    const raw = options.pageSize();
    return Number.isFinite(raw) && raw > 0 ? raw : 10;
  });

  const pageCount = computed<number>(() => {
    const explicit = options.pageCount();
    if (explicit !== undefined) {
      return Number.isFinite(explicit) && explicit >= 1 ? Math.floor(explicit) : 1;
    }
    const total = options.total();
    if (total !== undefined) {
      return pageCountOf(total, pageSize.value);
    }
    return 1;
  });

  const page = computed<number>(() => {
    const raw = controlledPage.value ?? internalPage.value;
    return clampPage(raw, pageCount.value);
  });

  const disabled = computed<boolean>(() => options.disabled());
  const hasHref = computed<boolean>(() => options.getHref() !== undefined);

  let cachedRange: { readonly key: string; readonly items: readonly PaginationRangeItem[] } | undefined;
  const items = computed<readonly PaginationRangeItem[]>(() => {
    const current = page.value;
    const count = pageCount.value;
    const siblingCount = options.siblingCount();
    const boundaryCount = options.boundaryCount();
    const key = `${current}:${count}:${siblingCount}:${boundaryCount}`;
    if (cachedRange?.key !== key) {
      cachedRange = {
        key,
        items: paginationRange({
          page: current,
          pageCount: count,
          siblingCount,
          boundaryCount,
        }),
      };
    }
    return cachedRange.items;
  });

  function stepTarget(step: PaginationStep, allowHeld = true): PaginationStepState {
    const activeHold = held.value;
    if (allowHeld && activeHold !== null && activeHold.step === step) {
      return { page: activeHold.page, disabled: false };
    }
    const current = page.value;
    const count = pageCount.value;
    const target =
      step === "previous"
        ? current - 1
        : step === "next"
          ? current + 1
          : step === "first"
            ? 1
            : count;
    const atEnd = step === "previous" || step === "first" ? current === 1 : current === count;
    return { page: clampPage(target, count), disabled: atEnd };
  }

  function stepState(step: PaginationStep): PaginationStepState {
    const target = stepTarget(step, true);
    return disabled.value ? { ...target, disabled: true } : target;
  }

  function keepFocus(pressed: { readonly el: HTMLElement; readonly slot: "link" | PaginationStep } | undefined): void {
    const root = options.root.value;
    const doc = root?.ownerDocument;
    if (!pressed || !root || !doc || !root.contains(doc.activeElement) || typeof requestAnimationFrame !== "function") {
      return;
    }
    clearFocusFrame();
    focusFrame = requestAnimationFrame(() => {
      focusFrame = undefined;
      if (doc.activeElement && doc.activeElement !== doc.body) {
        return;
      }
      const current = page.value;
      let target: HTMLElement | null = null;
      if (pressed.el.isConnected) {
        target = pressed.el;
      } else if (pressed.slot === "link") {
        for (const entry of links.values()) {
          if (entry.page() === current) {
            target = entry.el();
            break;
          }
        }
      } else {
        target = steps.get(pressed.slot)?.() ?? null;
      }
      target?.focus({ preventScroll: true });
    });
  }

  function go(
    targetPage: number,
    reason: PaginationPageChangeReason,
    event?: Event,
    pressed?: { readonly el: HTMLElement; readonly slot: "link" | PaginationStep },
  ): boolean {
    const target = clampPage(targetPage, pageCount.value);
    if (target === page.value) {
      return false;
    }
    const details = createPageChangeDetails(reason, event);
    options.onPageChange(target, details);
    if (details.canceled) {
      return false;
    }
    keepFocus(pressed);
    if (controlledPage.value === undefined) {
      internalPage.value = target;
    }
    options.onUpdatePage(target);
    return true;
  }

  function press(
    slot: "link" | PaginationStep,
    target: { readonly page: number; readonly disabled: boolean },
    event: MouseEvent,
    el: HTMLElement | null,
  ): void {
    if (target.disabled) {
      event.preventDefault();
      return;
    }
    if (opensElsewhere(event, el) || target.page === page.value) {
      return;
    }
    const reason: PaginationPageChangeReason = slot === "link" ? "item-press" : `${slot}-press`;
    // Keep a step link's href intact until the browser finishes the click's default navigation.
    if (slot !== "link" && el !== null && el.matches("a[href]")) {
      clearHold();
      held.value = { step: slot, page: target.page };
      holdTimer = setTimeout(() => {
        holdTimer = undefined;
        held.value = null;
      }, 0);
    }
    if (!go(target.page, reason, event, el ? { el, slot } : undefined)) {
      clearHold();
      event.preventDefault();
    }
  }

  function createStepper(step: PaginationStep) {
    return ({ reason = "imperative", event }: PaginationChangeOptions = {}): boolean => {
      const target = stepTarget(step, false);
      return !target.disabled && go(target.page, reason, event);
    };
  }

  const family: PaginationFamily = {
    page,
    pageCount,
    pageSize,
    items,
    disabled,
    hasHref,
    getHref: options.getHref,
    stepState,
    pressLink(targetPage, event, el) {
      press("link", { page: targetPage, disabled: disabled.value }, event, el);
    },
    pressStep(step, event, el) {
      press(step, stepState(step), event, el);
    },
    registerLink(id, getPage, getEl) {
      links.set(id, { page: getPage, el: getEl });
      return () => {
        links.delete(id);
      };
    },
    registerStep(step, getEl) {
      steps.set(step, getEl);
      return () => {
        if (steps.get(step) === getEl) {
          steps.delete(step);
        }
      };
    },
  };

  return {
    family,
    page,
    pageCount,
    pageSize,
    items,
    disabled,
    getPage: () => page.value,
    getPageCount: () => pageCount.value,
    setPage: (targetPage, { reason = "imperative", event }: PaginationChangeOptions = {}) =>
      go(targetPage, reason, event),
    next: createStepper("next"),
    previous: createStepper("previous"),
    first: createStepper("first"),
    last: createStepper("last"),
  };
}
