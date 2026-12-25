// State machine and image-status helper for JokiAvatar.
//
// The design and `imageStatus` follow ui-sdk's avatar primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/avatar/avatar.ts and image-status.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache
// License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own,
// written for Vue Vapor and XState v6.

import { createCallbackLogic, setup, types, type SnapshotFrom } from "xstate";

export type AvatarLoadingStatus = "idle" | "loading" | "loaded" | "error";

export type AvatarLoadingStatusChangeReason = "image-load" | "image-error" | "src-change";

export interface AvatarLoadingStatusChangeDetails {
  readonly reason: AvatarLoadingStatusChangeReason;
  readonly event?: Event | undefined;
}

export interface AvatarMachineInput {
  readonly onLoadingStatusChange?: (
    status: AvatarLoadingStatus,
    details: AvatarLoadingStatusChangeDetails,
  ) => void;
}

interface AvatarMachineContext {
  readonly input: AvatarMachineInput;
  readonly fallbackDelay: number;
}

type AvatarMachineEvent =
  | { readonly type: "IMAGE_BOUND" }
  | { readonly type: "IMAGE_DETACHED" }
  | { readonly type: "IMAGE_LOADING" }
  | { readonly type: "IMAGE_LOADED"; readonly event?: Event | undefined }
  | { readonly type: "IMAGE_ERROR"; readonly event?: Event | undefined }
  | { readonly type: "IMAGE_REMOVED" }
  | { readonly type: "CONFIGURE_FALLBACK"; readonly delay: number }
  | { readonly type: "RESET_FALLBACK" };

type Payload<Type extends AvatarMachineEvent["type"]> = Omit<
  Extract<AvatarMachineEvent, { type: Type }>,
  "type"
>;

export function hasImageSource(img: Pick<Element, "getAttribute">): boolean {
  return Boolean(img.getAttribute("src") || img.getAttribute("srcset"));
}

export function imageStatus(
  img: Pick<HTMLImageElement, "complete" | "naturalWidth">,
  hasSource: boolean,
): Exclude<AvatarLoadingStatus, "idle"> {
  if (!hasSource) return "error";
  if (!img.complete) return "loading";
  return img.naturalWidth > 0 ? "loaded" : "error";
}

const noop = () => ({});
const keepPreviousImage = () => ({});

export function normalizeFallbackDelay(delay: number | undefined): number {
  return typeof delay === "number" && Number.isFinite(delay) && delay > 0 ? delay : 0;
}

// Vue Vapor runs `onBeforeUnmount` before mounting a keyed replacement in the same update, so
// deferring removal by one microtask lets a replacement `IMAGE_BOUND` cancel it cleanly.
const deferRemovalActor = createCallbackLogic<{ type: never }>(({ sendBack }) => {
  let active = true;
  queueMicrotask(() => {
    if (active) sendBack({ type: "IMAGE_REMOVED" });
  });
  return () => {
    active = false;
  };
});

function configureFallback(
  context: AvatarMachineContext,
  rawDelay: number,
  state: "pending" | "waiting" | "ready",
) {
  const delay = normalizeFallbackDelay(rawDelay);
  if (delay <= 0) {
    if (state === "ready" && context.fallbackDelay === 0) return {};
    return { target: "ready" as const, context: { ...context, fallbackDelay: 0 } };
  }
  if (state !== "pending" && delay === context.fallbackDelay) return {};
  return {
    target: "waiting" as const,
    ...(state === "waiting" ? { reenter: true as const } : {}),
    context: { ...context, fallbackDelay: delay },
  };
}

export const avatarMachine = setup({
  schemas: {
    input: types<AvatarMachineInput>(),
    context: types<AvatarMachineContext>(),
    events: {
      IMAGE_BOUND: types<Payload<"IMAGE_BOUND">>(),
      IMAGE_DETACHED: types<Payload<"IMAGE_DETACHED">>(),
      IMAGE_LOADING: types<Payload<"IMAGE_LOADING">>(),
      IMAGE_LOADED: types<Payload<"IMAGE_LOADED">>(),
      IMAGE_ERROR: types<Payload<"IMAGE_ERROR">>(),
      IMAGE_REMOVED: types<Payload<"IMAGE_REMOVED">>(),
      CONFIGURE_FALLBACK: types<Payload<"CONFIGURE_FALLBACK">>(),
      RESET_FALLBACK: types<Payload<"RESET_FALLBACK">>(),
    },
  },
  actors: {
    deferRemoval: deferRemovalActor,
  },
  delays: {
    fallbackDelay: ({ context }) => context.fallbackDelay,
  },
  actions: {
    notifyLoading: ({ context }: { context: AvatarMachineContext }) => {
      context.input.onLoadingStatusChange?.("loading", { reason: "src-change" });
    },
    notifyLoaded: ({
      context,
      event,
    }: {
      context: AvatarMachineContext;
      event: { readonly event?: Event | undefined };
    }) => {
      context.input.onLoadingStatusChange?.("loaded", { reason: "image-load", event: event.event });
    },
    notifyError: ({
      context,
      event,
    }: {
      context: AvatarMachineContext;
      event: { readonly event?: Event | undefined };
    }) => {
      context.input.onLoadingStatusChange?.("error", { reason: "image-error", event: event.event });
    },
    notifyIdle: ({ context }: { context: AvatarMachineContext }) => {
      context.input.onLoadingStatusChange?.("idle", { reason: "src-change" });
    },
  },
}).createMachine({
  id: "jokiAvatar" as const,
  type: "parallel",
  context: ({ input }) => ({
    input,
    fallbackDelay: 0,
  }),
  states: {
    binding: {
      initial: "unbound",
      states: {
        unbound: {
          on: {
            IMAGE_BOUND: () => ({ target: "bound" }),
            IMAGE_DETACHED: noop,
          },
        },
        bound: {
          on: {
            IMAGE_BOUND: noop,
            IMAGE_DETACHED: () => ({ target: "detaching" }),
          },
        },
        detaching: {
          invoke: { src: "deferRemoval" },
          on: {
            IMAGE_BOUND: () => ({ target: "bound" }),
            IMAGE_DETACHED: noop,
            IMAGE_REMOVED: () => ({ target: "unbound" }),
          },
        },
      },
    },
    status: {
      initial: "idle",
      states: {
        idle: {
          on: {
            IMAGE_LOADING: (args, enq) => {
              enq(args.actions.notifyLoading, args);
              return { target: "loading" };
            },
            IMAGE_LOADED: (args, enq) => {
              enq(args.actions.notifyLoaded, args);
              return { target: "loaded" };
            },
            IMAGE_ERROR: (args, enq) => {
              enq(args.actions.notifyError, args);
              return { target: "error" };
            },
            IMAGE_REMOVED: noop,
          },
        },
        loading: {
          on: {
            IMAGE_LOADING: noop,
            IMAGE_LOADED: (args, enq) => {
              enq(args.actions.notifyLoaded, args);
              return { target: "loaded" };
            },
            IMAGE_ERROR: (args, enq) => {
              enq(args.actions.notifyError, args);
              return { target: "error" };
            },
            IMAGE_REMOVED: (args, enq) => {
              enq(args.actions.notifyIdle, args);
              return { target: "idle" };
            },
          },
        },
        loaded: {
          on: {
            IMAGE_LOADING: keepPreviousImage,
            IMAGE_LOADED: noop,
            IMAGE_ERROR: (args, enq) => {
              enq(args.actions.notifyError, args);
              return { target: "error" };
            },
            IMAGE_REMOVED: (args, enq) => {
              enq(args.actions.notifyIdle, args);
              return { target: "idle" };
            },
          },
        },
        error: {
          on: {
            IMAGE_LOADING: (args, enq) => {
              enq(args.actions.notifyLoading, args);
              return { target: "loading" };
            },
            IMAGE_LOADED: (args, enq) => {
              enq(args.actions.notifyLoaded, args);
              return { target: "loaded" };
            },
            IMAGE_ERROR: noop,
            IMAGE_REMOVED: (args, enq) => {
              enq(args.actions.notifyIdle, args);
              return { target: "idle" };
            },
          },
        },
      },
    },
    fallback: {
      initial: "pending",
      states: {
        pending: {
          on: {
            CONFIGURE_FALLBACK: ({ context, event }) =>
              configureFallback(context, event.delay, "pending"),
            RESET_FALLBACK: noop,
          },
        },
        waiting: {
          after: {
            fallbackDelay: () => ({ target: "ready" }),
          },
          on: {
            CONFIGURE_FALLBACK: ({ context, event }) =>
              configureFallback(context, event.delay, "waiting"),
            RESET_FALLBACK: ({ context }) => ({
              target: "pending",
              context: { ...context, fallbackDelay: 0 },
            }),
          },
        },
        ready: {
          on: {
            CONFIGURE_FALLBACK: ({ context, event }) =>
              configureFallback(context, event.delay, "ready"),
            RESET_FALLBACK: ({ context }) => ({
              target: "pending",
              context: { ...context, fallbackDelay: 0 },
            }),
          },
        },
      },
    },
  },
});

export function readAvatarStatus(snapshot: SnapshotFrom<typeof avatarMachine>): AvatarLoadingStatus {
  if (snapshot.matches({ status: "loading" })) return "loading";
  if (snapshot.matches({ status: "loaded" })) return "loaded";
  if (snapshot.matches({ status: "error" })) return "error";
  return "idle";
}
