import { setup, types } from "xstate";
import type { AvatarLoadingStatus } from "../../src/avatar/avatar-machine.ts";

export type AvatarModelInFlight = "none" | "valid" | "broken";

export interface AvatarModelContext {
  readonly status: AvatarLoadingStatus;
  readonly imageMounted: boolean;
  readonly inFlight: AvatarModelInFlight;
  readonly delayReady: boolean;
  readonly lastReported: AvatarLoadingStatus | null;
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
    status: "idle",
    imageMounted: false,
    inFlight: "none",
    delayReady: false,
    lastReported: null,
  },
  on: {
    ELAPSE_DELAY: ({ context }) =>
      context.delayReady ? {} : { context: { ...context, delayReady: true } },
  },
  states: {
    idle: {
      on: {
        START_VALID: ({ context }) => ({
          target: "loading",
          context: {
            ...context,
            status: "loading" as const,
            imageMounted: true,
            inFlight: "valid" as const,
            lastReported: "loading" as const,
          },
        }),
        START_BROKEN: ({ context }) => ({
          target: "loading",
          context: {
            ...context,
            status: "loading" as const,
            imageMounted: true,
            inFlight: "broken" as const,
            lastReported: "loading" as const,
          },
        }),
        MOUNT_CACHED: ({ context }) => ({
          target: "loaded",
          context: {
            ...context,
            status: "loaded" as const,
            imageMounted: true,
            inFlight: "none" as const,
            lastReported: "loaded" as const,
          },
        }),
        CLEAR_SRC: ({ context }) => ({
          target: "error",
          context: {
            ...context,
            status: "error" as const,
            imageMounted: true,
            inFlight: "none" as const,
            lastReported: "error" as const,
          },
        }),
      },
    },
    loading: {
      on: {
        RESOLVE_LOAD: ({ context }) =>
          context.inFlight === "valid"
            ? {
                target: "loaded",
                context: {
                  ...context,
                  status: "loaded" as const,
                  inFlight: "none" as const,
                  lastReported: "loaded" as const,
                },
              }
            : {},
        RESOLVE_ERROR: ({ context }) =>
          context.inFlight === "broken"
            ? {
                target: "error",
                context: {
                  ...context,
                  status: "error" as const,
                  inFlight: "none" as const,
                  lastReported: "error" as const,
                },
              }
            : {},
        CLEAR_SRC: ({ context }) => ({
          target: "error",
          context: {
            ...context,
            status: "error" as const,
            inFlight: "none" as const,
            lastReported: "error" as const,
          },
        }),
        REMOVE_IMAGE: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            status: "idle" as const,
            imageMounted: false,
            inFlight: "none" as const,
            lastReported: "idle" as const,
          },
        }),
      },
    },
    loaded: {
      on: {
        START_VALID: ({ context }) => ({
          context: {
            ...context,
            inFlight: "valid" as const,
          },
        }),
        START_BROKEN: ({ context }) => ({
          context: {
            ...context,
            inFlight: "broken" as const,
          },
        }),
        RESOLVE_LOAD: ({ context }) =>
          context.inFlight === "valid"
            ? {
                context: {
                  ...context,
                  inFlight: "none" as const,
                },
              }
            : {},
        RESOLVE_ERROR: ({ context }) =>
          context.inFlight === "broken"
            ? {
                target: "error",
                context: {
                  ...context,
                  status: "error" as const,
                  inFlight: "none" as const,
                  lastReported: "error" as const,
                },
              }
            : {},
        CLEAR_SRC: ({ context }) => ({
          target: "error",
          context: {
            ...context,
            status: "error" as const,
            inFlight: "none" as const,
            lastReported: "error" as const,
          },
        }),
        REMOVE_IMAGE: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            status: "idle" as const,
            imageMounted: false,
            inFlight: "none" as const,
            lastReported: "idle" as const,
          },
        }),
      },
    },
    error: {
      on: {
        START_VALID: ({ context }) => ({
          target: "loading",
          context: {
            ...context,
            status: "loading" as const,
            imageMounted: true,
            inFlight: "valid" as const,
            lastReported: "loading" as const,
          },
        }),
        START_BROKEN: ({ context }) => ({
          target: "loading",
          context: {
            ...context,
            status: "loading" as const,
            imageMounted: true,
            inFlight: "broken" as const,
            lastReported: "loading" as const,
          },
        }),
        REMOVE_IMAGE: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            status: "idle" as const,
            imageMounted: false,
            inFlight: "none" as const,
            lastReported: "idle" as const,
          },
        }),
      },
    },
  },
});
