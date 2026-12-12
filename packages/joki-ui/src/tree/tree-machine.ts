import { setup, types } from "xstate";
import type { JokiTreeItemData } from "./tree-context.js";

interface Input {
  selectAll(): void;
  expandSiblings(): void;
  focus(index: number): void;
  select(item: JokiTreeItemData): void;
  toggle(item: JokiTreeItemData): void;
}

interface Context {
  input: Input;
  active: string | undefined;
}

interface Recovery {
  value: string | undefined;
  index: number;
}

// The tab stop survives leaving the tree. Only a tree that still owns focus may move DOM focus on collapse.
export const treeMachine = setup({
  schemas: {
    input: types<Input>(),
    context: types<Context>(),
    events: {
      FOCUS: types<{ value: string }>(),
      BLUR: types<{}>(),
      HIDDEN: types<Recovery>(),
      MOVE: types<{ index: number }>(),
      PRESS: types<{ item: JokiTreeItemData; index: number }>(),
      SELECT_ALL: types<{}>(),
      EXPAND_SIBLINGS: types<{}>(),
      SELECT: types<{ item: JokiTreeItemData }>(),
      BRANCH: types<{
        item: JokiTreeItemData;
        expanded: boolean;
        forward: boolean;
        index: number;
      }>(),
    },
  },
  actions: {
    selectAll: ({ context }: { context: Context }) => context.input.selectAll(),
    expandSiblings: ({ context }: { context: Context }) => context.input.expandSiblings(),
    focus: ({ context, event }: { context: Context; event: { index: number } }) =>
      context.input.focus(event.index),
    select: ({ context, event }: { context: Context; event: { item: JokiTreeItemData } }) =>
      context.input.select(event.item),
    toggle: ({ context, event }: { context: Context; event: { item: JokiTreeItemData } }) =>
      context.input.toggle(event.item),
  },
}).createMachine({
  id: "tree" as const,
  initial: "outside",
  context: ({ input }) => ({ input, active: undefined }),
  on: {
    FOCUS: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, active: event.value },
    }),
    PRESS: (args, enq) => {
      enq(args.actions.focus, args);
      if (!args.event.item.disabled) {
        enq(args.actions.select, args);
        if (args.event.item.children?.length) enq(args.actions.toggle, args);
      }
      return {};
    },
  },
  states: {
    outside: {
      on: {
        HIDDEN: ({ context, event }) => ({ context: { ...context, active: event.value } }),
      },
    },
    focused: {
      on: {
        BLUR: () => ({ target: "outside" }),
        HIDDEN: (args, enq) => {
          if (args.event.index >= 0) enq(args.actions.focus, args);
          return { context: { ...args.context, active: args.event.value } };
        },
        MOVE: (args, enq) => {
          enq(args.actions.focus, args);
          return {};
        },
        SELECT_ALL: (args, enq) => {
          enq(args.actions.selectAll, args);
          return {};
        },
        EXPAND_SIBLINGS: (args, enq) => {
          enq(args.actions.expandSiblings, args);
          return {};
        },
        SELECT: (args, enq) => {
          if (!args.event.item.disabled) enq(args.actions.select, args);
          return {};
        },
        BRANCH: (args, enq) => {
          const { item, expanded, forward, index } = args.event;
          // Forward opens a closed branch, backward closes an open one. Otherwise visit the child or parent.
          if (item.children?.length && forward !== expanded && !item.disabled)
            enq(args.actions.toggle, args);
          else if (index >= 0 && (!forward || expanded)) enq(args.actions.focus, args);
          return {};
        },
      },
    },
  },
});
