// Core state, focus preservation, and link/button interaction logic for JokiPagination.
//
// Designed from Vercel's ui-sdk pagination primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/pagination/pagination.ts and
// packages/core/src/foundation/platform/button.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { computed, mergeProps, onBeforeUnmount, shallowRef, watch, type ComputedRef, type ShallowRef } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isLinkComponent, isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import {
  attachPaginationController,
  PAGINATION,
  type PaginationController,
  type PaginationFamily,
  type PaginationPageChangeDetails,
  type PaginationPageChangeReason,
  type PaginationPublicApi,
  type PaginationStep,
  type PaginationStepState,
} from "./pagination-context.js";
import { clampPage, pageCountOf, paginationRange, type PaginationRangeItem } from "./pagination-range.js";

export interface UseJokiPaginationOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly page: () => number | undefined;
  readonly defaultPage: () => number;
  readonly pageCount: () => number | undefined;
  readonly total: () => number | undefined;
  readonly pageSize: () => number;
  readonly siblingCount: () => number;
  readonly boundaryCount: () => number;
  readonly getHref: () => ((page: number) => string) | undefined;
  readonly disabled: () => boolean;
  readonly controller?: (() => PaginationController | undefined) | undefined;
  readonly onUpdatePage: (page: number) => void;
  readonly onPageChange: (page: number, details: PaginationPageChangeDetails) => void;
}

interface HeldStep {
  readonly step: PaginationStep;
  readonly page: number;
}

const CONTROL_HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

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
  readonly tag: PolymorphicAs;
  readonly hasHref: boolean;
  readonly href: string | undefined;
  readonly disabled: boolean;
  readonly current?: boolean;
  readonly attrs: Record<string, unknown>;
  readonly element: Readonly<ShallowRef<HTMLElement | null>>;
  readonly onPress: (event: MouseEvent, el: HTMLElement | null) => void;
}): Record<string, unknown> {
  const isButton =
    isTag(options.tag, "button") ||
    (typeof options.tag !== "string" &&
      typeof HTMLButtonElement !== "undefined" &&
      options.element.value instanceof HTMLButtonElement);
  const isNativeLink = isLinkComponent(options.tag, options.attrs, undefined, options.element.value);
  const isAnchor = isTag(options.tag, "a") || isNativeLink;
  const isLinkMode = options.hasHref || isNativeLink;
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
    type: isTag(options.tag, "button") ? "button" : undefined,
    ...(options.hasHref ? { href: !options.disabled ? options.href : undefined } : {}),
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
      if (event.defaultPrevented) return;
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
  asProp: () => PolymorphicAs | undefined,
  attrs: Record<string, unknown>,
  control: Readonly<ShallowRef<HTMLElement | null>>,
): {
  readonly tag: ComputedRef<PolymorphicAs>;
  readonly state: ComputedRef<PaginationStepState>;
  readonly bindings: ComputedRef<Record<string, unknown>>;
} {
  const pagination = useFamily(PAGINATION, partName, "JokiPagination");

  const tag = computed<PolymorphicAs>(() => asProp() ?? (pagination.hasHref.value ? "a" : "button"));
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
  readonly setPage: (page: number) => boolean;
  readonly next: () => boolean;
  readonly previous: () => boolean;
  readonly first: () => boolean;
  readonly last: () => boolean;
} {
  const internalPage = shallowRef(options.defaultPage());
  const held = shallowRef<HeldStep | null>(null);
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let focusFrame: number | undefined;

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
  });

  const controlledPage = computed<number | undefined>(() => options.page());

  watch(controlledPage, (next) => {
    if (held.value !== null && next !== held.value.page) {
      clearHold();
    }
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

  const items = computed<readonly PaginationRangeItem[]>(() =>
    paginationRange({
      page: page.value,
      pageCount: pageCount.value,
      siblingCount: options.siblingCount(),
      boundaryCount: options.boundaryCount(),
    }),
  );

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

  function keepFocus(pressedEl: HTMLElement | null): void {
    const root = options.root.value;
    const doc = root?.ownerDocument;
    if (!pressedEl || !root || !doc || !root.contains(doc.activeElement) || typeof requestAnimationFrame !== "function") {
      return;
    }
    clearFocusFrame();
    focusFrame = requestAnimationFrame(() => {
      focusFrame = undefined;
      if (doc.activeElement && doc.activeElement !== doc.body) {
        return;
      }
      const target = pressedEl.isConnected
        ? pressedEl
        : root.querySelector<HTMLElement>('[aria-current="page"]');
      target?.focus({ preventScroll: true });
    });
  }

  function go(
    targetPage: number,
    reason: PaginationPageChangeReason,
    event?: Event,
    pressedEl?: HTMLElement | null,
  ): boolean {
    const target = clampPage(targetPage, pageCount.value);
    if (target === page.value) {
      return false;
    }
    let isCanceled = false;
    const details: PaginationPageChangeDetails = {
      reason,
      event,
      cancel() {
        isCanceled = true;
      },
      get canceled() {
        return isCanceled;
      },
    };
    options.onPageChange(target, details);
    if (isCanceled) {
      return false;
    }
    if (reason === "imperative") {
      clearHold();
    }
    keepFocus(pressedEl ?? null);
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
    const targetPage = clampPage(target.page, pageCount.value);
    if (opensElsewhere(event, el) || targetPage === page.value) {
      return;
    }
    const reason: PaginationPageChangeReason = slot === "link" ? "item-press" : `${slot}-press`;
    // Keep a step link's href intact until the browser finishes the click's default navigation.
    if (slot !== "link" && el !== null && el.matches("a[href]")) {
      clearHold();
      held.value = { step: slot, page: targetPage };
      holdTimer = setTimeout(() => {
        holdTimer = undefined;
        held.value = null;
      }, 0);
    }
    if (!go(targetPage, reason, event, el)) {
      clearHold();
      event.preventDefault();
    }
  }

  function createStepper(step: PaginationStep) {
    return (): boolean => {
      const target = stepTarget(step, false);
      return !target.disabled && go(target.page, "imperative");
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
  };

  const publicApi: PaginationPublicApi = {
    getPage: () => page.value,
    getPageCount: () => pageCount.value,
    setPage: (targetPage) => go(targetPage, "imperative"),
    next: createStepper("next"),
    previous: createStepper("previous"),
    first: createStepper("first"),
    last: createStepper("last"),
  };

  if (options.controller !== undefined) {
    watch(
      options.controller,
      (controller, _prev, onCleanup) => {
        if (controller === undefined) return;
        onCleanup(attachPaginationController(controller, publicApi));
      },
      { immediate: true, flush: "sync" },
    );
  }

  return {
    family,
    page,
    pageCount,
    pageSize,
    items,
    disabled,
    ...publicApi,
  };
}
