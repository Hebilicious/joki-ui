import { setup, types } from "xstate";

export const MENUBAR_KEYS = ["file", "edit", "view", "help"] as const;
export type MenubarKey = (typeof MENUBAR_KEYS)[number];
export type EnabledMenubarKey = Exclude<MenubarKey, "help">;

export interface MenubarModelContext {
  readonly stop: MenubarKey;
  readonly openKey: EnabledMenubarKey | null;
  readonly focus: "initial" | "trigger" | "menu" | "elsewhere";
}

function openState<Target extends string>(key: EnabledMenubarKey, target: Target) {
  return {
    target,
    context: { stop: key, openKey: key, focus: "menu" as const },
  };
}

function arrowMove(context: MenubarModelContext, step: 1 | -1) {
  const index = MENUBAR_KEYS.indexOf(context.openKey!);
  const target = MENUBAR_KEYS[(index + step + MENUBAR_KEYS.length) % MENUBAR_KEYS.length]!;
  if (target === "help") {
    return { target: "idle" as const, context: { stop: "help" as const, openKey: null, focus: "trigger" as const } };
  }
  return openState(target, ".byAction" as const);
}

function clickInByAction(context: MenubarModelContext, key: EnabledMenubarKey) {
  if (context.openKey === key) {
    return { target: "#jokiMenubarWidget.idle" as const, context: { stop: key, openKey: null, focus: "trigger" as const } };
  }
  return openState(key, "byAction" as const);
}

export const menubarModel = setup({
  schemas: {
    context: types<MenubarModelContext>(),
    events: {
      CLICK_FILE: types<{}>(),
      CLICK_EDIT: types<{}>(),
      HOVER_EDIT: types<{}>(),
      HOVER_VIEW: types<{}>(),
      HOVER_HELP: types<{}>(),
      KEY_OPEN_FILE: types<{}>(),
      MENU_ARROW_RIGHT: types<{}>(),
      MENU_ARROW_LEFT: types<{}>(),
      ESCAPE: types<{}>(),
      CLICK_ELSEWHERE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiMenubarWidget" as const,
  initial: "idle",
  context: { stop: "file", openKey: null, focus: "initial" },
  states: {
    idle: {
      on: {
        CLICK_FILE: () => openState("file", "open.byAction"),
        CLICK_EDIT: () => openState("edit", "open.byAction"),
        KEY_OPEN_FILE: () => openState("file", "open.byAction"),
      },
    },
    open: {
      initial: "byAction",
      on: {
        HOVER_EDIT: ({ context }) => (context.openKey === "edit" ? {} : openState("edit", ".byHover")),
        HOVER_VIEW: ({ context }) => (context.openKey === "view" ? {} : openState("view", ".byHover")),
        HOVER_HELP: () => ({ target: "held", context: { stop: "help" as const, openKey: null, focus: "trigger" as const } }),
        MENU_ARROW_RIGHT: ({ context }) => arrowMove(context, 1),
        MENU_ARROW_LEFT: ({ context }) => arrowMove(context, -1),
        ESCAPE: ({ context }) => ({
          target: "idle",
          context: { stop: context.stop, openKey: null, focus: "trigger" as const },
        }),
        CLICK_ELSEWHERE: ({ context }) => ({
          target: "idle",
          context: { stop: context.stop, openKey: null, focus: "elsewhere" as const },
        }),
      },
      states: {
        byAction: {
          on: {
            CLICK_FILE: ({ context }) => clickInByAction(context, "file"),
            CLICK_EDIT: ({ context }) => clickInByAction(context, "edit"),
          },
        },
        byHover: {
          on: {
            CLICK_FILE: () => openState("file", "byAction"),
            CLICK_EDIT: () => openState("edit", "byAction"),
          },
        },
      },
    },
    held: {
      on: {
        HOVER_EDIT: () => openState("edit", "open.byHover"),
        HOVER_VIEW: () => openState("view", "open.byHover"),
        CLICK_FILE: () => openState("file", "open.byAction"),
        CLICK_EDIT: () => openState("edit", "open.byAction"),
        ESCAPE: () => ({ target: "idle", context: { stop: "help" as const, openKey: null, focus: "trigger" as const } }),
      },
    },
  },
});
