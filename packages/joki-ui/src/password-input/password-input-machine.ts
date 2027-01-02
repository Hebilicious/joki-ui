// Visibility state machine for JokiPasswordInput: owns hidden, visible, and transient
// masked-for-submit/reset/page-hide states with automatic reconciliation.
//
// Designed from Vercel's ui-sdk password-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/password-input/password-input.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor and XState v6.

import { setup, types, type SnapshotFrom } from "xstate";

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

export function createVisibleChangeDetails(
  reason: PasswordInputVisibleChangeReason,
  event?: Event,
): PasswordInputVisibleChangeDetails {
  let isCanceled = false;
  return {
    reason,
    event,
    cancel() {
      isCanceled = true;
    },
    get canceled() {
      return isCanceled;
    },
  };
}

export interface PasswordVisibilityMachineInput {
  readonly initialVisible: boolean;
}

interface PasswordVisibilityMachineContext {
  readonly initialVisible: boolean;
}

export const passwordVisibilityMachine = setup({
  schemas: {
    input: types<PasswordVisibilityMachineInput>(),
    context: types<PasswordVisibilityMachineContext>(),
    events: {
      SHOW: types<{}>(),
      HIDE: types<{}>(),
      MASK_TEMPORARILY: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiPasswordVisibility" as const,
  initial: "initializing",
  context: ({ input }) => ({ initialVisible: input.initialVisible }),
  states: {
    initializing: {
      always: ({ context }) => ({
        target: context.initialVisible ? "visible" : "hidden",
      }),
    },
    hidden: {
      on: {
        SHOW: { target: "visible" },
        HIDE: () => ({}),
        MASK_TEMPORARILY: () => ({}),
      },
    },
    visible: {
      on: {
        HIDE: { target: "hidden" },
        SHOW: () => ({}),
        MASK_TEMPORARILY: { target: "maskedForSubmit" },
      },
    },
    maskedForSubmit: {
      after: {
        0: { target: "visible" },
      },
      on: {
        SHOW: { target: "visible" },
        HIDE: { target: "hidden" },
        MASK_TEMPORARILY: { target: "maskedForSubmit", reenter: true },
      },
    },
  },
});

export type PasswordVisibilitySnapshot = SnapshotFrom<typeof passwordVisibilityMachine>;

export function isPasswordVisible(snapshot: PasswordVisibilitySnapshot): boolean {
  return snapshot.matches("visible") || snapshot.matches("maskedForSubmit");
}

export function passwordDomType(snapshot: PasswordVisibilitySnapshot): "password" | "text" {
  return snapshot.matches("visible") ? "text" : "password";
}
