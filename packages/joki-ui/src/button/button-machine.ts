/* Async action and delayed polite announcement state machine for JokiButton.

   The behavior follows ui-sdk's button and action primitives
   (https://github.com/vercel-labs/ui, packages/core/src/components/button/button.ts
   and packages/core/src/foundation/kernel/action.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { createCallbackLogic, setup, types } from "xstate";
import { announce } from "../shared/announce.js";

export type ButtonType = "button" | "submit" | "reset";

export interface ButtonState {
  readonly disabled: boolean;
  readonly pending: boolean;
  readonly error: unknown;
}

export const DEFAULT_PENDING_ANNOUNCEMENT = "Loading";
const PENDING_ANNOUNCE_DELAY_MS = 1000;

export interface ButtonMachineInput {
  readonly getAnnouncement: () => string;
  readonly getDocument: () => Document | undefined;
}

interface ButtonMachineContext {
  readonly input: ButtonMachineInput;
  readonly promise: PromiseLike<unknown> | null;
  readonly error: unknown;
}

interface AwaitPromiseInput {
  readonly promise: PromiseLike<unknown>;
}

interface AnnounceInput {
  readonly text: string;
  readonly doc: Document | undefined;
}

export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    (typeof value === "object" || typeof value === "function") &&
    value !== null &&
    "then" in value &&
    typeof (value as { then?: unknown }).then === "function"
  );
}

const awaitPromiseActor = createCallbackLogic<{ type: never }, AwaitPromiseInput>(({ input, sendBack }) => {
  let active = true;
  void Promise.resolve(input.promise).then(
    () => {
      if (active) sendBack({ type: "SETTLED" });
    },
    (error: unknown) => {
      if (active) sendBack({ type: "FAILED", error });
    },
  );
  return () => {
    active = false;
  };
});

const announcePendingActor = createCallbackLogic<{ type: never }, AnnounceInput>(({ input }) => {
  return announce(input.text, input.doc);
});

export const buttonMachine = setup({
  schemas: {
    input: types<ButtonMachineInput>(),
    context: types<ButtonMachineContext>(),
    events: {
      PRESS: types<{ readonly run: () => unknown }>(),
      SETTLED: types<{}>(),
      FAILED: types<{ readonly error: unknown }>(),
    },
  },
  actors: {
    awaitPromise: awaitPromiseActor,
    announcePending: announcePendingActor,
  },
}).createMachine({
  id: "jokiButton" as const,
  initial: "idle",
  context: ({ input }) => ({ input, promise: null, error: undefined }),
  states: {
    idle: {
      on: {
        PRESS: ({ context, event }) => {
          let result: unknown;
          try {
            result = event.run();
          } catch (caught) {
            return { context: { ...context, promise: null, error: caught } };
          }
          if (isPromiseLike(result)) {
            return {
              target: "pending",
              context: { ...context, promise: result, error: undefined },
            };
          }
          return { context: { ...context, promise: null, error: undefined } };
        },
      },
    },
    pending: {
      initial: "silent",
      invoke: {
        src: "awaitPromise",
        input: ({ context }) => ({
          promise: context.promise ?? Promise.resolve(),
        }),
      },
      on: {
        PRESS: () => ({}),
        SETTLED: ({ context }) => ({
          target: "idle",
          context: { ...context, promise: null, error: undefined },
        }),
        FAILED: ({ context, event }) => ({
          target: "idle",
          context: { ...context, promise: null, error: event.error },
        }),
      },
      states: {
        silent: {
          after: {
            [PENDING_ANNOUNCE_DELAY_MS]: () => ({ target: "announced" }),
          },
        },
        announced: {
          invoke: {
            src: "announcePending",
            input: ({ context }) => ({
              text: context.input.getAnnouncement(),
              doc: context.input.getDocument(),
            }),
          },
        },
      },
    },
  },
});
