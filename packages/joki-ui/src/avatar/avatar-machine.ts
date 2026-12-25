// State machine and image-status helper for JokiAvatar.
//
// The design and `imageStatus` follow ui-sdk's avatar primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/avatar/avatar.ts and image-status.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache
// License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own,
// written for Vue Vapor and XState v6.

import { setup, types, type SnapshotFrom } from "xstate";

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
  | { readonly type: "IMAGE_LOADING" }
  | { readonly type: "IMAGE_LOADED"; readonly event?: Event | undefined }
  | { readonly type: "IMAGE_ERROR"; readonly event?: Event | undefined }
  | { readonly type: "IMAGE_REMOVED" }
  | { readonly type: "CONFIGURE_FALLBACK"; readonly delay: number };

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

export const avatarMachine = setup({
  schemas: {
    input: types<AvatarMachineInput>(),
    context: types<AvatarMachineContext>(),
    events: {
      IMAGE_LOADING: types<Payload<"IMAGE_LOADING">>(),
      IMAGE_LOADED: types<Payload<"IMAGE_LOADED">>(),
      IMAGE_ERROR: types<Payload<"IMAGE_ERROR">>(),
      IMAGE_REMOVED: types<Payload<"IMAGE_REMOVED">>(),
      CONFIGURE_FALLBACK: types<Payload<"CONFIGURE_FALLBACK">>(),
    },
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
            CONFIGURE_FALLBACK: ({ context, event }) => {
              const delay = normalizeFallbackDelay(event.delay);
              return delay > 0
                ? { target: "waiting", context: { ...context, fallbackDelay: delay } }
                : { target: "ready", context: { ...context, fallbackDelay: 0 } };
            },
          },
        },
        waiting: {
          after: {
            fallbackDelay: () => ({ target: "ready" }),
          },
          on: {
            CONFIGURE_FALLBACK: ({ context, event }) => {
              const delay = normalizeFallbackDelay(event.delay);
              if (delay <= 0) {
                return { target: "ready", context: { ...context, fallbackDelay: 0 } };
              }
              if (delay === context.fallbackDelay) return {};
              return {
                target: "waiting",
                reenter: true,
                context: { ...context, fallbackDelay: delay },
              };
            },
          },
        },
        ready: {
          on: {
            CONFIGURE_FALLBACK: ({ context, event }) => {
              const delay = normalizeFallbackDelay(event.delay);
              if (delay <= 0) {
                return context.fallbackDelay === 0 ? {} : { context: { ...context, fallbackDelay: 0 } };
              }
              if (delay === context.fallbackDelay) return {};
              return { target: "waiting", context: { ...context, fallbackDelay: delay } };
            },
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
