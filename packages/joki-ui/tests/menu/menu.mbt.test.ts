import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { MenuActionContext } from "../../src/index.ts";
import ActionMenu from "./fixtures/ActionMenu.vue";
import CheckableMenuMbt from "./fixtures/CheckableMenuMbt.vue";
import ControlledMenu from "./fixtures/ControlledMenu.vue";
import { actionMenuModel, checkableMenuModel, menuModel } from "./menu.model.ts";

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
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_ELSEWHERE: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createCheckableMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

interface ActionMenuObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly itemStatus: "idle" | "pending" | "failed";
  readonly ariaBusy: string | null;
  readonly ariaDisabled: string | null;
  readonly runs: number;
  readonly aborts: number;
  readonly errorText: string;
  readonly focus: "initial" | "menu" | "trigger" | "elsewhere";
}

function createActionMenuSut() {
  return createSut(actionMenuModel, {
    create: () => {
      const open = shallowRef(false);
      let runs = 0;
      let aborts = 0;
      let pendingResolve: (() => void) | null = null;
      let pendingReject: ((reason?: unknown) => void) | null = null;

      const view = render(
        withProps(ActionMenu, () => ({
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
          handler: (value: string, { signal }: MenuActionContext) => {
            runs += 1;
            if (value === "rename") return;
            signal.addEventListener("abort", () => {
              aborts += 1;
            });
            return new Promise<void>((resolve, reject) => {
              pendingResolve = resolve;
              pendingReject = reject;
            });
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
          ACTIVATE_SYNC: async () => {
            await userEvent.click(screen.getByRole("menuitem", { name: /Rename/ }));
          },
          ACTIVATE_ASYNC: async () => {
            await userEvent.click(screen.getByRole("menuitem", { name: /Archive/ }));
          },
          REPRESS_PENDING: async () => {
            const archive = screen.getByRole("menuitem", { name: /Archive/ });
            archive.click();
            await userEvent.keyboard("{Enter}");
          },
          RESOLVE: async () => {
            const resolve = pendingResolve;
            pendingResolve = null;
            pendingReject = null;
            resolve?.();
            await Promise.resolve();
          },
          REJECT: async () => {
            const reject = pendingReject;
            pendingResolve = null;
            pendingReject = null;
            reject?.(new Error("boom"));
            await Promise.resolve();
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
        read: (): ActionMenuObservation => {
          const trigger = triggerEl();
          const elsewhere = elsewhereEl();
          const menu = screen.queryByRole("menu", { name: "Actions" });
          const archive = menu !== null ? screen.getByRole("menuitem", { name: /Archive/ }) : null;
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const inMenu = menu !== null && active !== null && menu.contains(active);
          const focus = inMenu
            ? "menu"
            : active === trigger
              ? "trigger"
              : active === elsewhere
                ? "elsewhere"
                : "initial";
          const itemStatus =
            archive === null
              ? "idle"
              : archive.hasAttribute("data-pending")
                ? "pending"
                : archive.hasAttribute("data-error")
                  ? "failed"
                  : "idle";
          const errorText = menu !== null ? (screen.getByTestId("error-archive").textContent ?? "") : "";
          return {
            open: menu !== null,
            modelOpen: open.value,
            itemStatus,
            ariaBusy: archive?.getAttribute("aria-busy") ?? null,
            ariaDisabled: archive?.getAttribute("aria-disabled") ?? null,
            runs,
            aborts,
            errorText,
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): ActionMenuObservation => {
      const isOpen = snapshot.matches("open");
      const isPending = snapshot.matches({ open: "pending" });
      const itemStatus = isPending
        ? "pending"
        : snapshot.matches({ open: { ready: "failed" } })
          ? "failed"
          : "idle";
      return {
        open: isOpen,
        modelOpen: isOpen,
        itemStatus,
        ariaBusy: isPending ? "true" : null,
        ariaDisabled: isPending ? "true" : null,
        runs: snapshot.context.runs,
        aborts: snapshot.context.aborts,
        errorText: isOpen ? snapshot.context.errorText : "",
        focus: snapshot.context.focus,
      };
    },
  });
}

describe("JokiMenu async @action model-based tests", () => {
  test("covers sync action, pending re-press suppression, rejection recovery, and abort on Escape or outside click", async () => {
    const { coverage } = await testPaths(actionMenuModel, {
      cover: {
        requirements: {
          "async action rejects, retries, ignores re-press while pending, and closes on resolve": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "ACTIVATE_ASYNC",
            ({ event }) => event.type === "REPRESS_PENDING",
            ({ event }) => event.type === "REJECT",
            ({ event }) => event.type === "ACTIVATE_ASYNC",
            ({ event }) => event.type === "RESOLVE",
          ],
          "Escape while pending aborts signal and next open runs sync action": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "ACTIVATE_ASYNC",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "ACTIVATE_SYNC",
          ],
          "outside click while pending aborts signal": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "ACTIVATE_ASYNC",
            ({ event }) => event.type === "CLICK_ELSEWHERE",
          ],
          "Escape and outside click while idle close without aborting": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "CLICK_ELSEWHERE",
          ],
        },
      },
      sut: createActionMenuSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of sync/async actions, re-presses, settlements, and dismissal match the model", async () => {
    const { coverage } = await propertyTest(actionMenuModel, {
      seed: 2028,
      numRuns: 15,
      maxCommands: 10,
      events: {
        OPEN_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
        ACTIVATE_SYNC: { generate: fc.constant({}), offModel: "unsendable" },
        ACTIVATE_ASYNC: { generate: fc.constant({}), offModel: "unsendable" },
        REPRESS_PENDING: { generate: fc.constant({}), offModel: "unsendable" },
        RESOLVE: { generate: fc.constant({}), offModel: "unsendable" },
        REJECT: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_ELSEWHERE: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createActionMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
