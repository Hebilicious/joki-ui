import { mergeProps, type Component } from "vue";
import { callEventHandler, omitAttrs } from "./event-attrs.js";
import { isInputMethodKeydown } from "./input-method.js";

export type PolymorphicAs = string | Component;

export function isTag(as: PolymorphicAs, tag: string): boolean {
  return typeof as === "string" && as.toLowerCase() === tag;
}

export function resolveElement(target: unknown): HTMLElement | null {
  if (target instanceof HTMLElement) return target;
  if (target !== null && typeof target === "object" && "$el" in target) {
    const el = (target as { readonly $el?: unknown }).$el;
    if (el instanceof HTMLElement) return el;
  }
  return null;
}

export function focusElement(target: unknown): void {
  const el = resolveElement(target);
  if (el !== null) {
    el.focus();
    return;
  }
  if (target !== null && typeof target === "object" && "focus" in target && typeof target.focus === "function") {
    (target.focus as () => void)();
  }
}

const ACTION_HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

function isNativeInteractive(target: EventTarget | null): boolean {
  if (target instanceof HTMLButtonElement) return true;
  return target instanceof HTMLAnchorElement && target.hasAttribute("href");
}

function hasHrefValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== false;
}

export interface ActionBindingsOptions {
  readonly as: PolymorphicAs;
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
  const isButton = isTag(options.as, "button");
  const isLink =
    isTag(options.as, "a") && (hasHrefValue(options.extra?.href) || hasHrefValue(options.attrs?.href));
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
    type: isButton ? "button" : undefined,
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
          if (!event.repeat && event.currentTarget instanceof HTMLElement) {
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
        !(event.currentTarget instanceof HTMLButtonElement) &&
        event.target === event.currentTarget &&
        event.key === " " &&
        event.currentTarget instanceof HTMLElement
      ) {
        event.currentTarget.click();
      }
    },
  };

  if (options.attrs === undefined) return base;
  return mergeProps(base, omitAttrs(options.attrs, ACTION_HANDLED_ATTRS));
}
