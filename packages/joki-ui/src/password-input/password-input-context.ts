// Shared context and public types for JokiPasswordInput.
//
// Designed from Vercel's ui-sdk password-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/password-input/password-input.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import type { InjectionKey } from "vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";

export type PasswordInputAutoComplete = "current-password" | "new-password" | "off" | (string & {});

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

export const PASSWORD_INPUT: InjectionKey<PasswordInputContext> = Symbol("joki-password-input");
