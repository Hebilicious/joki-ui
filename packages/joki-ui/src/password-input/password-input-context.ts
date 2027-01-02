// Shared context and public types for JokiPasswordInput.
//
// Designed from Vercel's ui-sdk password-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/password-input/password-input.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";

export type PasswordInputAutoComplete = "current-password" | "new-password" | "off" | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type PasswordInputVisibleChangeReason =
  | "toggle-press"
  | "form-submit"
  | "reset"
  | "page-hide"
  | "imperative"
  | (string & {});

export interface PasswordInputVisibleChangeDetails {
  readonly reason: PasswordInputVisibleChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface PasswordInputState {
  readonly visible: boolean;
  readonly capsLock: boolean;
  readonly filled: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
}

export interface PasswordInputContext {
  readonly state: () => PasswordInputState;
  readonly syncControlId: (id: string | undefined) => void;
  readonly registerControl: (element: HTMLInputElement | null) => void;
  readonly controlAttrs: (callSiteAttrs: Record<string, unknown>) => Record<string, unknown>;
  readonly toggleAttrs: (
    asTag: PolymorphicAs,
    callSiteAttrs: Record<string, unknown>,
  ) => Record<string, unknown>;
}

export interface PasswordInputPublicApi {
  readonly getValue: () => string;
  readonly setValue: (value: string) => boolean;
  readonly clear: () => boolean;
  readonly isVisible: () => boolean;
  readonly setVisible: (visible: boolean) => boolean;
  readonly toggleVisible: () => boolean;
  readonly focus: () => void;
}

export const PASSWORD_INPUT: InjectionKey<PasswordInputContext> = Symbol("joki-password-input");

declare const PASSWORD_INPUT_CONTROLLER_BRAND: unique symbol;

export interface PasswordInputController extends PasswordInputPublicApi {
  readonly [PASSWORD_INPUT_CONTROLLER_BRAND]: true;
}

const passwordInputControllers = new WeakMap<
  PasswordInputController,
  ShallowRef<PasswordInputPublicApi | null>
>();

export function attachPasswordInputController(
  controller: PasswordInputController,
  api: PasswordInputPublicApi,
): () => void {
  const slot = passwordInputControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createPasswordInputController(): PasswordInputController {
  const api = shallowRef<PasswordInputPublicApi | null>(null);
  const raw: PasswordInputPublicApi = {
    getValue: () => api.value?.getValue() ?? "",
    setValue: (value) => api.value?.setValue(value) ?? false,
    clear: () => api.value?.clear() ?? false,
    isVisible: () => api.value?.isVisible() ?? false,
    setVisible: (visible) => api.value?.setVisible(visible) ?? false,
    toggleVisible: () => api.value?.toggleVisible() ?? false,
    focus: () => api.value?.focus(),
  };
  const controller = markRaw(raw) as PasswordInputController;
  passwordInputControllers.set(controller, api);
  return controller;
}
