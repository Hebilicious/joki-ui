import { setup, types } from "xstate";
import { activeAfterOptionsChange } from "../shared/listbox-core.js";

export interface ListboxMachineInput {
  readonly commit: (index: number) => void;
  readonly canOpenChange?: ((open: boolean) => boolean) | undefined;
  readonly blocked?: boolean | undefined;
}

interface ListboxMachineContext {
  readonly input: ListboxMachineInput;
  readonly active: number;
  readonly blocked: boolean;
}

type ListboxMachineEvent =
  | { readonly type: "OPEN"; readonly index: number }
  | { readonly type: "CLOSE" }
  | { readonly type: "MOVE"; readonly index: number }
  | { readonly type: "COMMIT" }
  | { readonly type: "SET_BLOCKED"; readonly blocked: boolean }
  | { readonly type: "OPTIONS_CHANGED"; readonly enabled: readonly number[] };

type Payload<Type extends ListboxMachineEvent["type"]> = Omit<Extract<ListboxMachineEvent, { type: Type }>, "type">;

export const listboxMachine = setup({
  schemas: {
    context: types<ListboxMachineContext>(),
    input: types<ListboxMachineInput>(),
    events: {
      OPEN: types<Payload<"OPEN">>(),
      CLOSE: types<Payload<"CLOSE">>(),
      MOVE: types<Payload<"MOVE">>(),
      COMMIT: types<Payload<"COMMIT">>(),
      SET_BLOCKED: types<Payload<"SET_BLOCKED">>(),
      OPTIONS_CHANGED: types<Payload<"OPTIONS_CHANGED">>(),
    },
  },
  actions: {
    commit: ({ context }: { context: ListboxMachineContext }) => context.input.commit(context.active),
  },
}).createMachine({
  id: "listbox" as const,
  initial: "closed",
  context: ({ input }) => ({ input, active: -1, blocked: input.blocked === true }),
  states: {
    closed: {
      on: {
        OPEN: ({ context, event }) => {
          if (context.blocked || context.input.canOpenChange?.(true) === false) return undefined;
          return { target: "open", context: { ...context, active: event.index } };
        },
        SET_BLOCKED: ({ context, event }) =>
          context.blocked === event.blocked ? undefined : { context: { ...context, blocked: event.blocked } },
      },
    },
    open: {
      on: {
        CLOSE: ({ context }) => {
          if (context.input.canOpenChange?.(false) === false) return undefined;
          return { target: "closed", context: { ...context, active: -1 } };
        },
        SET_BLOCKED: ({ context, event }) =>
          event.blocked ? { target: "closed", context: { ...context, blocked: true, active: -1 } } : undefined,
        MOVE: ({ context, event }) => ({ context: { ...context, active: event.index } }),
        COMMIT: (args, enq) => {
          if (args.context.active >= 0) enq(args.actions.commit, args);
          if (args.context.input.canOpenChange?.(false) === false) return undefined;
          return { target: "closed", context: { ...args.context, active: -1 } };
        },
        OPTIONS_CHANGED: ({ context, event }) => {
          const active = activeAfterOptionsChange(context.active, event.enabled);
          return active === context.active ? undefined : { context: { ...context, active } };
        },
      },
    },
  },
});
