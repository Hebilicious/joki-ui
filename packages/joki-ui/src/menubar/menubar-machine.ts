import { setup, types } from "xstate";
import type { MenubarOpenFocus } from "./menubar-context.js";

export interface MenubarMachineInput {
  readonly openMember: (key: string, focus: MenubarOpenFocus) => void;
  readonly closeMember: (key: string, focus: boolean) => void;
  readonly focusTrigger: (key: string) => void;
  readonly stopAim: () => void;
}

export interface MenubarMachineContext {
  readonly input: MenubarMachineInput;
  readonly stop: string | null;
  readonly activeKey: string | null;
}

type Enq<Args> = (action: (args: Args) => void, args: Args) => void;

function pressTrigger<
  Args extends {
    readonly context: MenubarMachineContext;
    readonly event: { readonly key: string; readonly disabled: boolean };
  },
>(args: Args, enq: Enq<Args>, mode: "idle" | "held" | "byAction" | "byHover") {
  const previous = mode === "byAction" || mode === "byHover" ? args.context.activeKey : null;
  const { key, disabled } = args.event;

  if (disabled) {
    enq(({ context }) => {
      context.input.stopAim();
      if (previous !== null) context.input.closeMember(previous, false);
      context.input.focusTrigger(key);
    }, args);
    return {
      target: "#menubar.idle" as const,
      context: { ...args.context, stop: key, activeKey: null },
    };
  }

  if (mode === "byAction" && previous === key) {
    enq(({ context }) => {
      context.input.stopAim();
      context.input.closeMember(key, true);
    }, args);
    return {
      target: "#menubar.idle" as const,
      context: { ...args.context, activeKey: null },
    };
  }

  if (mode === "byHover" && previous === key) {
    enq(({ context }) => context.input.stopAim(), args);
    return { target: "#menubar.open.byAction" as const };
  }

  enq(({ context }) => {
    context.input.stopAim();
    if (previous !== null) context.input.closeMember(previous, false);
    context.input.openMember(key, "popup");
  }, args);
  return {
    target: "#menubar.open.byAction" as const,
    context: { ...args.context, stop: key, activeKey: key },
  };
}

function hoverMember<
  Args extends {
    readonly context: MenubarMachineContext;
    readonly event: { readonly key: string; readonly disabled: boolean };
  },
>(args: Args, enq: Enq<Args>, fromOpen: boolean) {
  const previous = fromOpen ? args.context.activeKey : null;
  const { key, disabled } = args.event;
  if (fromOpen && previous === key) return {};

  if (disabled) {
    enq(({ context }) => {
      context.input.stopAim();
      if (previous !== null) context.input.closeMember(previous, false);
      context.input.focusTrigger(key);
    }, args);
    return {
      target: "#menubar.held" as const,
      context: { ...args.context, stop: key, activeKey: key },
    };
  }

  enq(({ context }) => {
    context.input.stopAim();
    if (previous !== null) context.input.closeMember(previous, false);
    context.input.openMember(key, "popup");
  }, args);
  return {
    target: "#menubar.open.byHover" as const,
    context: { ...args.context, stop: key, activeKey: key },
  };
}

export const menubarMachine = setup({
  schemas: {
    input: types<MenubarMachineInput>(),
    context: types<MenubarMachineContext>(),
    events: {
      REMEMBER: types<{ readonly key: string }>(),
      OPEN: types<{ readonly key: string; readonly focus: MenubarOpenFocus }>(),
      EXTERNAL_OPEN: types<{ readonly key: string }>(),
      PRESS_TRIGGER: types<{ readonly key: string; readonly disabled: boolean }>(),
      HOVER: types<{ readonly key: string; readonly disabled: boolean }>(),
      MOVE_FOCUS: types<{ readonly key: string }>(),
      CLOSE: types<{ readonly focus: boolean }>(),
      SYNC_CLOSED: types<{ readonly key: string }>(),
      RELEASE_HELD: types<{ readonly key: string }>(),
      UNREGISTER: types<{ readonly key: string }>(),
    },
  },
}).createMachine({
  id: "menubar" as const,
  initial: "idle",
  context: ({ input }) => ({ input, stop: null, activeKey: null }),
  on: {
    REMEMBER: ({ context, event }) => ({
      context: { ...context, stop: event.key },
    }),
    OPEN: (args, enq) => {
      const previous = args.context.activeKey;
      const { key, focus } = args.event;
      enq(({ context }) => {
        context.input.stopAim();
        if (previous !== null && previous !== key) context.input.closeMember(previous, false);
        context.input.openMember(key, focus);
      }, args);
      return {
        target: ".open.byAction",
        context: { ...args.context, stop: key, activeKey: key },
      };
    },
    EXTERNAL_OPEN: (args, enq) => {
      const previous = args.context.activeKey;
      const { key } = args.event;
      enq(({ context }) => {
        context.input.stopAim();
        if (previous !== null && previous !== key) context.input.closeMember(previous, false);
      }, args);
      return {
        target: ".open.byAction",
        context: { ...args.context, stop: key, activeKey: key },
      };
    },
    MOVE_FOCUS: (args, enq) => {
      const previous = args.context.activeKey;
      const { key } = args.event;
      enq(({ context }) => {
        context.input.stopAim();
        if (previous !== null) context.input.closeMember(previous, false);
        context.input.focusTrigger(key);
      }, args);
      return {
        target: ".idle",
        context: { ...args.context, stop: key, activeKey: null },
      };
    },
    HOVER: () => ({}),
    CLOSE: () => ({}),
    SYNC_CLOSED: () => ({}),
    RELEASE_HELD: () => ({}),
    UNREGISTER: ({ context, event }) => {
      const stop = context.stop === event.key ? null : context.stop;
      if (context.activeKey === event.key) {
        return { target: ".idle", context: { ...context, stop, activeKey: null } };
      }
      return { context: { ...context, stop } };
    },
  },
  states: {
    idle: {
      on: {
        PRESS_TRIGGER: (args, enq) => pressTrigger(args, enq, "idle"),
      },
    },
    open: {
      initial: "byAction",
      on: {
        EXTERNAL_OPEN: (args, enq) => {
          const previous = args.context.activeKey;
          const { key } = args.event;
          if (previous === key) return {};
          enq(({ context }) => {
            context.input.stopAim();
            if (previous !== null) context.input.closeMember(previous, false);
          }, args);
          return {
            target: ".byAction",
            context: { ...args.context, stop: key, activeKey: key },
          };
        },
        HOVER: (args, enq) => hoverMember(args, enq, true),
        CLOSE: (args, enq) => {
          const previous = args.context.activeKey;
          const { focus } = args.event;
          enq(({ context }) => {
            context.input.stopAim();
            if (previous !== null) context.input.closeMember(previous, focus);
          }, args);
          return { target: "idle", context: { ...args.context, activeKey: null } };
        },
        SYNC_CLOSED: (args, enq) => {
          if (args.context.activeKey !== args.event.key) return {};
          enq(({ context }) => context.input.stopAim(), args);
          return { target: "idle", context: { ...args.context, activeKey: null } };
        },
      },
      states: {
        byAction: {
          on: {
            PRESS_TRIGGER: (args, enq) => pressTrigger(args, enq, "byAction"),
          },
        },
        byHover: {
          on: {
            PRESS_TRIGGER: (args, enq) => pressTrigger(args, enq, "byHover"),
          },
        },
      },
    },
    held: {
      on: {
        HOVER: (args, enq) => hoverMember(args, enq, false),
        PRESS_TRIGGER: (args, enq) => pressTrigger(args, enq, "held"),
        CLOSE: (args, enq) => {
          enq(({ context }) => context.input.stopAim(), args);
          return { target: "idle", context: { ...args.context, activeKey: null } };
        },
        RELEASE_HELD: ({ context, event }) =>
          context.activeKey === event.key ? { target: "idle", context: { ...context, activeKey: null } } : {},
      },
    },
  },
});
