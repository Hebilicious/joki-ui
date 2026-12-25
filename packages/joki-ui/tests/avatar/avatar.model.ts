import { setup, types } from "xstate";
import type { AvatarLoadingStatus } from "../../src/avatar/avatar-machine.ts";

export type AvatarModelInFlight = "none" | "valid" | "broken";

export interface AvatarModelContext {
  readonly inFlight: AvatarModelInFlight;
  readonly delayReady: boolean;
  readonly lastReported: AvatarLoadingStatus | null;
}

function enterLoading(context: AvatarModelContext, inFlight: "valid" | "broken") {
  return {
    target: ".loading" as const,
    context: { ...context, inFlight, lastReported: "loading" as const },
  };
}

function enterError(context: AvatarModelContext, target: "error" | ".error" = "error") {
  return {
    target,
    context: { ...context, inFlight: "none" as const, lastReported: "error" as const },
  };
}

export const avatarModel = setup({
  schemas: {
    context: types<AvatarModelContext>(),
    events: {
      START_VALID: types<{}>(),
      START_BROKEN: types<{}>(),
      RESOLVE_LOAD: types<{}>(),
      RESOLVE_ERROR: types<{}>(),
      CLEAR_SRC: types<{}>(),
      REMOVE_IMAGE: types<{}>(),
      MOUNT_CACHED: types<{}>(),
      ELAPSE_DELAY: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiAvatarWidget" as const,
  initial: "idle",
  context: {
    inFlight: "none",
    delayReady: false,
    lastReported: null,
  },
  on: {
    ELAPSE_DELAY: ({ context }) =>
      context.delayReady ? {} : { context: { ...context, delayReady: true } },
    START_VALID: ({ context }) => enterLoading(context, "valid"),
    START_BROKEN: ({ context }) => enterLoading(context, "broken"),
    CLEAR_SRC: ({ context }) => enterError(context, ".error"),
    REMOVE_IMAGE: ({ context }) => ({
      target: ".idle",
      context: { ...context, inFlight: "none" as const, lastReported: "idle" as const },
    }),
  },
  states: {
    idle: {
      on: {
        MOUNT_CACHED: ({ context }) => ({
          target: "loaded",
          context: { ...context, inFlight: "none" as const, lastReported: "loaded" as const },
        }),
        REMOVE_IMAGE: () => ({}),
      },
    },
    loading: {
      on: {
        RESOLVE_LOAD: ({ context }) =>
          context.inFlight === "valid"
            ? {
                target: "loaded",
                context: { ...context, inFlight: "none" as const, lastReported: "loaded" as const },
              }
            : {},
        RESOLVE_ERROR: ({ context }) =>
          context.inFlight === "broken" ? enterError(context) : {},
      },
    },
    loaded: {
      on: {
        START_VALID: ({ context }) => ({ context: { ...context, inFlight: "valid" as const } }),
        START_BROKEN: ({ context }) => ({ context: { ...context, inFlight: "broken" as const } }),
        RESOLVE_LOAD: ({ context }) =>
          context.inFlight === "valid" ? { context: { ...context, inFlight: "none" as const } } : {},
        RESOLVE_ERROR: ({ context }) =>
          context.inFlight === "broken" ? enterError(context) : {},
      },
    },
    error: {
      on: {
        CLEAR_SRC: () => ({}),
      },
    },
  },
});
