// Shared context, public types, and external controller for JokiPasswordInput.
//
// Designed from Vercel's ui-sdk password-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/password-input/password-input.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { shallowRef, type InjectionKey } from "vue";
import type { InputValueChangeReason } from "../input/input-context.js";
import type { PasswordInputVisibleChangeReason } from "./password-input-machine.js";

export type PasswordInputAutoComplete = "current-password" | "new-password" | "off" | (string & {});

export interface PasswordInputState {
  readonly visible: boolean;
  readonly capsLock: boolean;
  readonly filled: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
}

export interface PasswordInputDataAttrs {
  readonly "data-state": "visible" | "hidden";
  readonly "data-capslock": "" | undefined;
  readonly "data-filled": "" | undefined;
  readonly "data-disabled": "" | undefined;
  readonly "data-readonly": "" | undefined;
  readonly "data-required": "" | undefined;
}

export interface PasswordInputChangeOptions<Reason extends string> {
  readonly reason?: Reason | undefined;
  readonly event?: Event | undefined;
}

export interface PasswordInputPublicApi {
  readonly getValue: () => string;
  readonly setValue: (
    value: string,
    options?: PasswordInputChangeOptions<InputValueChangeReason>,
  ) => boolean;
  readonly clear: (options?: PasswordInputChangeOptions<InputValueChangeReason>) => boolean;
  readonly isVisible: () => boolean;
  readonly setVisible: (
    visible: boolean,
    options?: PasswordInputChangeOptions<PasswordInputVisibleChangeReason>,
  ) => boolean;
  readonly toggleVisible: (
    options?: PasswordInputChangeOptions<PasswordInputVisibleChangeReason>,
  ) => boolean;
  readonly focus: () => void;
}

export interface PasswordInputContext {
  readonly state: () => PasswordInputState;
  readonly dataAttrs: () => PasswordInputDataAttrs;
  readonly controlId: () => string;
  readonly syncControlId: (id: string | undefined) => void;
  readonly registerControl: (element: HTMLInputElement | null) => void;
  readonly controlAttrs: (
    callSiteAttrs: Record<string, unknown>,
    explicitId?: string,
  ) => Record<string, unknown>;
  readonly toggleAttrs: (
    asTag: string,
    getToggleElement: () => HTMLElement | null,
    callSiteAttrs: Record<string, unknown>,
  ) => Record<string, unknown>;
}

export const PASSWORD_INPUT: InjectionKey<PasswordInputContext> = Symbol("joki-password-input");

const CONTROLLER_API = Symbol("joki-password-input-controller-api");

export interface PasswordInputController extends PasswordInputPublicApi {
  readonly [CONTROLLER_API]: { value: PasswordInputPublicApi | null };
}

export function attachPasswordInputController(
  controller: PasswordInputController,
  api: PasswordInputPublicApi,
): () => void {
  controller[CONTROLLER_API].value = api;
  return () => {
    if (controller[CONTROLLER_API].value === api) {
      controller[CONTROLLER_API].value = null;
    }
  };
}

export function createPasswordInputController(): PasswordInputController {
  const api = shallowRef<PasswordInputPublicApi | null>(null);
  return {
    [CONTROLLER_API]: api,
    getValue: () => api.value?.getValue() ?? "",
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    clear: (options) => api.value?.clear(options) ?? false,
    isVisible: () => api.value?.isVisible() ?? false,
    setVisible: (visible, options) => api.value?.setVisible(visible, options) ?? false,
    toggleVisible: (options) => api.value?.toggleVisible(options) ?? false,
    focus: () => api.value?.focus(),
  };
}
