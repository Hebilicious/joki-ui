import { createAsyncLogic, setup, types } from "xstate";

export interface MenuActionContext {
  readonly signal: AbortSignal;
}

export type MenuActionHandler = (
  value: string,
  context: MenuActionContext,
) => void | PromiseLike<unknown>;

export interface MenuItemState {
  readonly disabled: boolean;
  readonly pending: boolean;
  readonly error: unknown;
}

export interface MenuActionMachineInput {
  readonly onComplete: () => void;
}

interface PendingRun {
  readonly promise: PromiseLike<unknown>;
  readonly controller: AbortController;
  readonly closeOnSelect: boolean;
}

interface MenuActionMachineContext {
  readonly input: MenuActionMachineInput;
  readonly activeRun: PendingRun | null;
  readonly error: unknown;
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    "then" in value &&
    typeof value.then === "function"
  );
}

const awaitActionActor = createAsyncLogic({
  schemas: {
    input: types<PendingRun>(),
    output: types<void>(),
  },
  run: ({ input, signal }) => {
    const onAbort = (): void => {
      input.controller.abort();
    };
    signal.addEventListener("abort", onAbort, { once: true });
    return Promise.resolve(input.promise).then(
      () => {
        signal.removeEventListener("abort", onAbort);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        throw error;
      },
    );
  },
});

export const menuActionMachine = setup({
  schemas: {
    input: types<MenuActionMachineInput>(),
    context: types<MenuActionMachineContext>(),
    events: {
      ACTIVATE: types<{
        readonly value: string | undefined;
        readonly action: MenuActionHandler | undefined;
        readonly closeOnSelect: boolean;
        readonly onSelect?: () => void;
      }>(),
      CANCEL: types<{}>(),
    },
  },
  actors: {
    awaitAction: awaitActionActor,
  },
  actions: {
    complete: ({ context }: { context: MenuActionMachineContext }) => {
      context.input.onComplete();
    },
  },
}).createMachine({
  id: "jokiMenuAction" as const,
  initial: "ready",
  context: ({ input }) => ({ input, activeRun: null, error: undefined }),
  states: {
    ready: {
      initial: "idle",
      on: {
        ACTIVATE: (args, enq) => {
          const { context, event } = args;
          event.onSelect?.();
          if (event.value === undefined || event.action === undefined) {
            if (event.closeOnSelect) enq(args.actions.complete, args);
            return {
              target: ".idle",
              context: { ...context, activeRun: null, error: undefined },
            };
          }
          const controller = new AbortController();
          let result: unknown;
          try {
            result = event.action(event.value, { signal: controller.signal });
          } catch (caught) {
            return {
              target: ".failed",
              context: { ...context, activeRun: null, error: caught },
            };
          }
          if (isPromiseLike(result)) {
            return {
              target: "pending",
              context: {
                ...context,
                activeRun: {
                  promise: result,
                  controller,
                  closeOnSelect: event.closeOnSelect,
                },
                error: undefined,
              },
            };
          }
          if (event.closeOnSelect) enq(args.actions.complete, args);
          return {
            target: ".idle",
            context: { ...context, activeRun: null, error: undefined },
          };
        },
      },
      states: {
        idle: {
          on: {
            CANCEL: () => ({}),
          },
        },
        failed: {
          on: {
            CANCEL: ({ context }) => ({
              target: "idle",
              context: { ...context, activeRun: null, error: undefined },
            }),
          },
        },
      },
    },
    pending: {
      invoke: {
        src: "awaitAction",
        input: ({ context }) => {
          if (context.activeRun === null) {
            throw new Error("menuActionMachine entered pending without an active run");
          }
          return context.activeRun;
        },
        onDone: (args, enq) => {
          if (args.context.activeRun?.closeOnSelect) {
            enq(args.actions.complete, args);
          }
          return {
            target: "ready.idle",
            context: { ...args.context, activeRun: null, error: undefined },
          };
        },
        onError: ({ context, event }) => ({
          target: "ready.failed",
          context: { ...context, activeRun: null, error: event.error },
        }),
      },
      on: {
        ACTIVATE: () => ({}),
        CANCEL: ({ context }) => ({
          target: "ready.idle",
          context: { ...context, activeRun: null, error: undefined },
        }),
      },
    },
  },
});
