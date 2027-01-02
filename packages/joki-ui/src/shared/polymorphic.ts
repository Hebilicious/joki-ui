import {
  mergeProps,
  shallowRef,
  type Component,
  type ShallowRef,
} from "vue";
import { callEventHandler, omitAttrs } from "./event-attrs.js";
import { isInputMethodKeydown } from "./input-method.js";

export type PolymorphicAs = string | Component;

export function isTag(as: PolymorphicAs, tag: string): boolean {
  return typeof as === "string" && as.toLowerCase() === tag;
}

function isHtmlElement(value: unknown): value is HTMLElement {
  return typeof HTMLElement !== "undefined" && value instanceof HTMLElement;
}

function isHtmlButton(value: unknown): value is HTMLButtonElement {
  return typeof HTMLButtonElement !== "undefined" && value instanceof HTMLButtonElement;
}

function isHtmlAnchorWithHref(value: unknown): value is HTMLAnchorElement {
  return typeof HTMLAnchorElement !== "undefined" && value instanceof HTMLAnchorElement && value.hasAttribute("href");
}

export function resolveElement(target: unknown): HTMLElement | null {
  if (isHtmlElement(target)) return target;
  if (target !== null && typeof target === "object" && "$el" in target) {
    const el = (target as { readonly $el?: unknown }).$el;
    if (isHtmlElement(el)) return el;
  }
  return null;
}

export function focusElement(target: unknown, fallback?: HTMLElement | null): void {
  if (
    !isHtmlElement(target) &&
    target !== null &&
    typeof target === "object" &&
    "focus" in target &&
    typeof target.focus === "function"
  ) {
    (target.focus as () => void)();
    return;
  }
  const el = resolveElement(target) ?? fallback ?? null;
  if (el !== null) {
    el.focus();
  }
}

export type ElementDirective = (el: Element) => () => void;

export function usePolymorphicElement(): readonly [Readonly<ShallowRef<HTMLElement | null>>, ElementDirective] {
  const element = shallowRef<HTMLElement | null>(null);
  const vElement: ElementDirective = (el) => {
    const resolved = isHtmlElement(el) ? el : null;
    element.value = resolved;
    return () => {
      if (element.value === resolved) element.value = null;
    };
  };
  return [element, vElement] as const;
}

const ACTION_HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

function isNativeInteractive(target: EventTarget | null): boolean {
  return isHtmlButton(target) || isHtmlAnchorWithHref(target);
}

function hasLinkTarget(value: unknown): boolean {
  return value !== undefined && value !== null && value !== false;
}

export function isLinkComponent(
  as: PolymorphicAs,
  attrs?: Record<string, unknown>,
  extra?: Record<string, unknown>,
  element?: HTMLElement | null,
): boolean {
  if (isTag(as, "a")) {
    return hasLinkTarget(extra?.href) || hasLinkTarget(attrs?.href);
  }
  if (typeof as !== "string") {
    if (
      hasLinkTarget(extra?.href) ||
      hasLinkTarget(attrs?.href) ||
      hasLinkTarget(extra?.to) ||
      hasLinkTarget(attrs?.to)
    ) {
      return true;
    }
    return isHtmlAnchorWithHref(element);
  }
  return false;
}

export interface ActionBindingsOptions {
  readonly as: PolymorphicAs;
  readonly element?: HTMLElement | null | undefined;
  readonly disabled?: boolean | undefined;
  readonly focusableWhenDisabled?: boolean | undefined;
  readonly tabindex?: number | undefined;
  readonly keyboardActivation?: boolean | undefined;
  readonly attrs?: Record<string, unknown> | undefined;
  readonly extra?: Record<string, unknown> | undefined;
  readonly onPress?: ((event: MouseEvent) => void) | undefined;
  readonly onKeydown?: ((event: KeyboardEvent) => void) | undefined;
}

export function buildActionBindings(options: ActionBindingsOptions): Record<string, unknown> {
  const isButton =
    isTag(options.as, "button") || (typeof options.as !== "string" && isHtmlButton(options.element));
  const isLink = isLinkComponent(options.as, options.attrs, options.extra, options.element);
  const disabled = options.disabled === true;
  const focusable = options.focusableWhenDisabled === true;
  const unfocusable = disabled && !focusable;
  const nativeDisabled = isButton && unfocusable;
  const ariaDisabled = disabled && !nativeDisabled;
  const keyboardActivation = options.keyboardActivation !== false;

  const extraRole = typeof options.extra?.role === "string" ? options.extra.role : undefined;
  const role = extraRole ?? (isButton || isLink ? undefined : "button");
  const extraTabindex = typeof options.extra?.tabindex === "number" ? options.extra.tabindex : undefined;
  const tabindex =
    options.tabindex !== undefined
      ? options.tabindex
      : extraTabindex !== undefined
        ? extraTabindex
        : isButton
          ? undefined
          : isLink
            ? unfocusable
              ? -1
              : undefined
            : unfocusable
              ? undefined
              : 0;

  const extraAriaDisabled = options.extra?.["aria-disabled"];
  const base: Record<string, unknown> = {
    ...options.extra,
    type: isTag(options.as, "button") ? "button" : undefined,
    role,
    tabindex,
    disabled: nativeDisabled ? true : undefined,
    "aria-disabled": ariaDisabled ? "true" : extraAriaDisabled,
    onClick: (event: MouseEvent) => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (options.attrs !== undefined) {
        callEventHandler(options.attrs.onClick, event);
        if (event.defaultPrevented) return;
      }
      options.onPress?.(event);
    },
    onKeydown: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (options.attrs !== undefined) {
        callEventHandler(options.attrs.onKeydown, event);
        if (event.defaultPrevented) return;
      }
      options.onKeydown?.(event);
      if (event.defaultPrevented) return;
      if (disabled) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
        }
        return;
      }
      if (
        keyboardActivation &&
        !isButton &&
        !isNativeInteractive(event.currentTarget) &&
        event.target === event.currentTarget
      ) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat && isHtmlElement(event.currentTarget)) {
            event.currentTarget.click();
          }
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
        }
      }
    },
    onKeyup: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (options.attrs !== undefined) {
        callEventHandler(options.attrs.onKeyup, event);
        if (event.defaultPrevented) return;
      }
      if (disabled) {
        if (event.key === " ") {
          event.preventDefault();
        }
        return;
      }
      if (
        keyboardActivation &&
        !isButton &&
        !isNativeInteractive(event.currentTarget) &&
        event.target === event.currentTarget &&
        event.key === " " &&
        isHtmlElement(event.currentTarget)
      ) {
        event.currentTarget.click();
      }
    },
  };

  if (options.attrs === undefined) return base;
  return mergeProps(base, omitAttrs(options.attrs, ACTION_HANDLED_ATTRS));
}
