import { cleanup, render, screen, within } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick } from "vue";

import AppMenubar from "./fixtures/AppMenubar.vue";
import { menubarModel, type EnabledMenubarKey, type MenubarKey } from "./menubar.model.ts";

interface MenubarObservation {
  readonly openKey: EnabledMenubarKey | null;
  readonly barState: string | null;
  readonly stop: MenubarKey | null;
  readonly focus: "initial" | "trigger" | "menu" | "elsewhere";
}

const LABELS: Readonly<Record<MenubarKey, string>> = {
  file: "File",
  edit: "Edit",
  view: "View",
  help: "Help",
};

function createMenubarSut() {
  return createSut(menubarModel, {
    create: () => {
      const view = render(AppMenubar);
      const barEl = () => screen.getByRole("menubar", { name: "Application" });
      const triggerEl = (key: MenubarKey) => within(barEl()).getByRole("menuitem", { name: LABELS[key] });
      const elsewhereEl = () => screen.getByRole("button", { name: "Before" });

      function dispatchHover(key: MenubarKey) {
        const el = triggerEl(key);
        const rect = el.getBoundingClientRect();
        el.dispatchEvent(
          new PointerEvent("pointerenter", {
            bubbles: false,
            pointerType: "mouse",
            clientX: rect.left + rect.width / 2,
            clientY: rect.top + rect.height / 2,
          }),
        );
      }

      return {
        events: {
          CLICK_FILE: async () => {
            triggerEl("file").click();
          },
          CLICK_EDIT: async () => {
            triggerEl("edit").click();
          },
          HOVER_EDIT: async () => {
            dispatchHover("edit");
          },
          HOVER_VIEW: async () => {
            dispatchHover("view");
          },
          HOVER_HELP: async () => {
            dispatchHover("help");
          },
          KEY_OPEN_FILE: async () => {
            triggerEl("file").focus();
            await userEvent.keyboard("{ArrowDown}");
          },
          MENU_ARROW_RIGHT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          MENU_ARROW_LEFT: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          CLICK_ELSEWHERE: async () => {
            await userEvent.click(elsewhereEl());
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): MenubarObservation => {
          const bar = barEl();
          const openKey =
            (["file", "edit", "view"] as const).find(
              (key) => screen.queryByRole("menu", { name: LABELS[key] }) !== null,
            ) ?? null;
          const stop =
            (["file", "edit", "view", "help"] as const).find(
              (key) => triggerEl(key).getAttribute("tabindex") === "0",
            ) ?? null;
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const openMenu = openKey === null ? null : screen.queryByRole("menu", { name: LABELS[openKey] });
          const inMenu = openMenu !== null && active !== null && openMenu.contains(active);
          const onTrigger =
            active !== null && (["file", "edit", "view", "help"] as const).some((key) => triggerEl(key) === active);
          const focus = inMenu
            ? "menu"
            : onTrigger
              ? "trigger"
              : active === elsewhereEl()
                ? "elsewhere"
                : "initial";
          return {
            openKey,
            barState: bar.dataset.state ?? null,
            stop,
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): MenubarObservation => {
      const openKey = snapshot.matches("open") ? snapshot.context.openKey : null;
      return {
        openKey,
        barState: openKey !== null ? "open" : "closed",
        stop: snapshot.context.stop,
        focus: snapshot.context.focus,
      };
    },
  });
}

describe("JokiMenubar model-based tests", () => {
  test("covers open/close, hover switching, hover-then-click promotion, held disabled trigger, and cross-menu arrows", async () => {
    const { coverage } = await testPaths(menubarModel, {
      cover: {
        requirements: {
          "hover switches menu, first click promotes to byAction keeping it open, second click closes": [
            ({ event }) => event.type === "CLICK_FILE",
            ({ event }) => event.type === "HOVER_EDIT",
            ({ event }) => event.type === "CLICK_EDIT",
            ({ event }) => event.type === "CLICK_EDIT",
          ],
          "hovering disabled Help enters held mode, hovering View reopens, Escape closes": [
            ({ event }) => event.type === "CLICK_FILE",
            ({ event }) => event.type === "HOVER_HELP",
            ({ event }) => event.type === "HOVER_VIEW",
            ({ event }) => event.type === "ESCAPE",
          ],
          "Escape releases held mode": [
            ({ event }) => event.type === "CLICK_FILE",
            ({ event }) => event.type === "HOVER_HELP",
            ({ event }) => event.type === "ESCAPE",
          ],
          "keyboard open, ArrowRight across menus, ArrowLeft onto disabled Help closes to trigger": [
            ({ event }) => event.type === "KEY_OPEN_FILE",
            ({ event }) => event.type === "MENU_ARROW_RIGHT",
            ({ event }) => event.type === "MENU_ARROW_LEFT",
            ({ event }) => event.type === "MENU_ARROW_LEFT",
          ],
          "outside click closes open menu": [
            ({ event }) => event.type === "CLICK_EDIT",
            ({ event }) => event.type === "CLICK_ELSEWHERE",
          ],
        },
      },
      sut: createMenubarSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores hovering triggers while idle", async () => {
    await testPaths(menubarModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        HOVER_EDIT: ({ snapshot }) => snapshot.matches("idle"),
        HOVER_VIEW: ({ snapshot }) => snapshot.matches("idle"),
        HOVER_HELP: ({ snapshot }) => snapshot.matches("idle"),
      },
      sut: createMenubarSut(),
    });
  });

  test("random interleavings of click, hover, disabled hold, cross-menu arrows, and dismissal match the model", async () => {
    const { coverage } = await propertyTest(menubarModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        CLICK_FILE: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_EDIT: { generate: fc.constant({}), offModel: "unsendable" },
        HOVER_EDIT: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_VIEW: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_HELP: { generate: fc.constant({}), offModel: "ignored" },
        KEY_OPEN_FILE: { generate: fc.constant({}), offModel: "unsendable" },
        MENU_ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        MENU_ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_ELSEWHERE: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createMenubarSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
