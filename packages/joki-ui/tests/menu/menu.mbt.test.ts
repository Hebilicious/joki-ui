import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import CheckableMenuMbt from "./fixtures/CheckableMenuMbt.vue";
import ControlledMenu from "./fixtures/ControlledMenu.vue";
import { checkableMenuModel, menuModel } from "./menu.model.ts";

interface MenuObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly expanded: string | null;
  readonly focusedItem: string | null;
  readonly lastChosen: string | null;
  readonly focus: "initial" | "menu" | "trigger" | "elsewhere";
}

function createMenuSut() {
  return createSut(menuModel, {
    create: () => {
      const open = shallowRef(false);
      let lastChosen: string | null = null;
      const view = render(
        withProps(ControlledMenu, () => ({
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
          onChoose: (action: string) => {
            lastChosen = action;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "Actions" });
      const elsewhereEl = () => screen.getByRole("button", { name: "Elsewhere" });

      return {
        events: {
          OPEN_CLICK: async () => {
            await userEvent.click(triggerEl());
          },
          OPEN_ARROW_DOWN: async () => {
            triggerEl().focus();
            await userEvent.keyboard("{ArrowDown}");
          },
          OPEN_ARROW_UP: async () => {
            triggerEl().focus();
            await userEvent.keyboard("{ArrowUp}");
          },
          OPEN_RAPID_DOWN_THEN_UP: async () => {
            const button = triggerEl();
            button.focus();
            button.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
            button.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
            await nextTick();
          },
          MODEL_OPEN: async () => {
            open.value = true;
            await nextTick();
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          SELECT_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          CLICK_DISABLED: async () => {
            // Dispatch a click directly on the disabled menuitem without synthetic mouse focus
            // so we verify the component ignores clicks on disabled items completely.
            screen.getByRole("menuitem", { name: "Duplicate" }).click();
            await nextTick();
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          MODEL_CLOSE: async () => {
            open.value = false;
            await nextTick();
          },
          CLICK_ELSEWHERE: async () => {
            await userEvent.click(elsewhereEl());
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): MenuObservation => {
          const trigger = triggerEl();
          const elsewhere = elsewhereEl();
          const menu = screen.queryByRole("menu", { name: "Actions" });
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const inMenu = menu !== null && active !== null && menu.contains(active);
          const focusedItem = inMenu ? (active.textContent?.trim().toLowerCase() ?? null) : null;
          const focus = inMenu
            ? "menu"
            : active === trigger
              ? "trigger"
              : active === elsewhere
                ? "elsewhere"
                : "initial";
          return {
            open: menu !== null,
            modelOpen: open.value,
            expanded: trigger.getAttribute("aria-expanded"),
            focusedItem,
            lastChosen,
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): MenuObservation => {
      const isOpen = snapshot.matches("open");
      return {
        open: isOpen,
        modelOpen: isOpen,
        expanded: isOpen ? "true" : "false",
        focusedItem: isOpen ? snapshot.context.focused : null,
        lastChosen: snapshot.context.lastChosen,
        focus: snapshot.context.focus,
      };
    },
  });
}

interface CheckableMenuObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly focusedItem: string | null;
  readonly sidebarModel: boolean;
  readonly sortModel: string | null;
  readonly sidebarChecked: string | null;
  readonly wrapChecked: string | null;
  readonly nameChecked: string | null;
  readonly dateChecked: string | null;
  readonly focus: "initial" | "menu" | "trigger" | "elsewhere";
}

function createCheckableMenuSut() {
  return createSut(checkableMenuModel, {
    create: () => {
      const open = shallowRef(false);
      const sidebar = shallowRef(true);
      const sort = shallowRef<string | null>("name");
      const view = render(
        withProps(CheckableMenuMbt, () => ({
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
          sidebar: sidebar.value,
          "onUpdate:sidebar": (next: boolean) => {
            sidebar.value = next;
          },
          sort: sort.value,
          "onUpdate:sort": (next: string | null) => {
            sort.value = next;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "View" });
      const elsewhereEl = () => screen.getByRole("button", { name: "Elsewhere" });

      return {
        events: {
          OPEN_CLICK: async () => {
            await userEvent.click(triggerEl());
          },
          OPEN_ARROW_UP: async () => {
            triggerEl().focus();
            await userEvent.keyboard("{ArrowUp}");
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          ACTIVATE_SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          ACTIVATE_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          CLICK_SIDEBAR: async () => {
            await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "Sidebar" }));
          },
          CLICK_DISABLED: async () => {
            screen.getByRole("menuitemcheckbox", { name: "Locked" }).click();
            await nextTick();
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
        read: (): CheckableMenuObservation => {
          const trigger = triggerEl();
          const elsewhere = elsewhereEl();
          const menu = screen.queryByRole("menu", { name: "View" });
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const inMenu = menu !== null && active !== null && menu.contains(active);
          const focusedItem = inMenu ? (active.textContent?.trim().toLowerCase() ?? null) : null;
          const focus = inMenu
            ? "menu"
            : active === trigger
              ? "trigger"
              : active === elsewhere
                ? "elsewhere"
                : "initial";
          return {
            open: menu !== null,
            modelOpen: open.value,
            focusedItem,
            sidebarModel: sidebar.value,
            sortModel: sort.value,
            sidebarChecked: menu !== null ? screen.getByRole("menuitemcheckbox", { name: "Sidebar" }).getAttribute("aria-checked") : null,
            wrapChecked: menu !== null ? screen.getByRole("menuitemcheckbox", { name: "Wrap" }).getAttribute("aria-checked") : null,
            nameChecked: menu !== null ? screen.getByRole("menuitemradio", { name: "Name" }).getAttribute("aria-checked") : null,
            dateChecked: menu !== null ? screen.getByRole("menuitemradio", { name: "Date" }).getAttribute("aria-checked") : null,
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): CheckableMenuObservation => {
      const isOpen = snapshot.matches("open");
      const { focused, sidebar, wrap, sort, focus } = snapshot.context;
      return {
        open: isOpen,
        modelOpen: isOpen,
        focusedItem: isOpen ? focused : null,
        sidebarModel: sidebar,
        sortModel: sort,
        sidebarChecked: isOpen ? String(sidebar) : null,
        wrapChecked: isOpen ? String(wrap) : null,
        nameChecked: isOpen ? String(sort === "name") : null,
        dateChecked: isOpen ? String(sort === "date") : null,
        focus,
      };
    },
  });
}

describe("JokiMenu model-based tests", () => {
  test("covers arrow-open vs normal-open focus precedence, rapid arrow override, roving navigation, Enter select, and dismissal", async () => {
    const { coverage } = await testPaths(menuModel, {
      cover: {
        requirements: {
          "rapid ArrowDown then ArrowUp lets last arrow win, Escape closes, next click opens on first item": [
            ({ event }) => event.type === "OPEN_RAPID_DOWN_THEN_UP",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "OPEN_CLICK",
          ],
          "ArrowDown opens on Rename, ArrowDown skips disabled Duplicate to Archive, Enter selects": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "SELECT_ENTER",
          ],
          "ArrowUp opens on Delete, ArrowUp moves to Archive, outside click closes without choosing": [
            ({ event }) => event.type === "OPEN_ARROW_UP",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "CLICK_ELSEWHERE",
          ],
          "controlled v-model open and close": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
        },
      },
      sut: createMenuSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores disabled menuitem clicks while open and Escape/MODEL_CLOSE while closed", async () => {
    await testPaths(menuModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        CLICK_DISABLED: ({ snapshot }) => snapshot.matches("open"),
        ESCAPE: true,
        MODEL_CLOSE: true,
      },
      sut: createMenuSut(),
    });
  });

  test("random interleavings of arrow opens, rapid arrows, roving, selection, and dismissal match the model", async () => {
    const { coverage } = await propertyTest(menuModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        OPEN_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_RAPID_DOWN_THEN_UP: { generate: fc.constant({}), offModel: "unsendable" },
        MODEL_OPEN: { generate: fc.constant({}), offModel: "ignored" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        SELECT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_DISABLED: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_ELSEWHERE: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("covers checkbox toggles, radio single-choice, stay-open vs closeOnSelect, and uncontrolled close/reopen persistence", async () => {
    const { coverage } = await testPaths(checkableMenuModel, {
      cover: {
        requirements: {
          "Space toggles Sidebar staying open, ArrowDown skips disabled Locked to Wrap, Enter toggles Wrap and closes, reopen preserves Wrap": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "ACTIVATE_SPACE",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "ACTIVATE_ENTER",
            ({ event }) => event.type === "OPEN_CLICK",
          ],
          "ArrowUp opens on Date, Space selects Date and closes, reopen selects Name staying open, Escape closes": [
            ({ event }) => event.type === "OPEN_ARROW_UP",
            ({ event }) => event.type === "ACTIVATE_SPACE",
            ({ event }) => event.type === "OPEN_ARROW_UP",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "ACTIVATE_ENTER",
            ({ event }) => event.type === "ESCAPE",
          ],
          "click toggles Sidebar staying open, outside click dismisses": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "CLICK_SIDEBAR",
            ({ event }) => event.type === "CLICK_ELSEWHERE",
          ],
        },
      },
      sut: createCheckableMenuSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores disabled checkbox clicks while open and Escape while closed", async () => {
    await testPaths(checkableMenuModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        CLICK_DISABLED: ({ snapshot }) => snapshot.matches("open"),
        ESCAPE: true,
      },
      sut: createCheckableMenuSut(),
    });
  });

  test("random interleavings of checkbox toggles, radio picks, roving, and dismissal match the model", async () => {
    const { coverage } = await propertyTest(checkableMenuModel, {
      seed: 2027,
      numRuns: 15,
      maxCommands: 10,
      events: {
        OPEN_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        ACTIVATE_SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        ACTIVATE_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_SIDEBAR: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_DISABLED: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_ELSEWHERE: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createCheckableMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
