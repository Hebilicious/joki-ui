import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledToolbar from "./fixtures/ControlledToolbar.vue";
import { FOCUSABLE_ITEMS, toolbarModel, type ToolbarItemKey } from "./toolbar.model.ts";

interface ToolbarObservation {
  readonly state: "outside" | "toolbar" | "menu";
  readonly boldPressed: boolean;
  readonly tabStops: readonly string[];
  readonly focusedItem: string | null;
  readonly lastFont: string | null;
}

const ITEM_NAMES: Readonly<Record<ToolbarItemKey, string>> = {
  bold: "Bold",
  undo: "Undo",
  redo: "Redo",
  font: "Font",
  help: "Help",
};

const KEY_BY_NAME: Readonly<Record<string, ToolbarItemKey>> = {
  Bold: "bold",
  Undo: "undo",
  Redo: "redo",
  Font: "font",
  Help: "help",
};

function keyOfElement(el: Element): ToolbarItemKey | undefined {
  return KEY_BY_NAME[el.textContent?.trim() ?? ""];
}

function createToolbarSut() {
  return createSut(toolbarModel, {
    create: () => {
      const groupDisabled = shallowRef(false);
      const styles = shallowRef<string[]>([]);
      const lastFont = shallowRef<string | null>(null);

      const view = render(
        withProps(ControlledToolbar, () => ({
          groupDisabled: groupDisabled.value,
          styles: styles.value,
          "onUpdate:styles": (next: string[]) => {
            styles.value = next;
          },
          onSelectFont: (font: string) => {
            lastFont.value = font;
          },
        })),
      );

      const itemEl = (key: ToolbarItemKey) =>
        key === "help"
          ? screen.getByRole("link", { name: "Help" })
          : screen.getByRole("button", { name: ITEM_NAMES[key] });
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_ITEM: async ({ item }) => {
            itemEl(item).focus();
            await nextTick();
          },
          ARROW_RIGHT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_LEFT: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          HOME: async () => {
            await userEvent.keyboard("{Home}");
          },
          END: async () => {
            await userEvent.keyboard("{End}");
          },
          SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          ARROW_DOWN: async () => {
            const fontEl = itemEl("font");
            const shouldOpen = document.activeElement === fontEl && !groupDisabled.value;
            await userEvent.keyboard("{ArrowDown}");
            if (shouldOpen) {
              await waitFor(() => {
                const sans = screen.queryByRole("menuitem", { name: "Sans" });
                if (sans === null || document.activeElement !== sans) throw new Error("waiting for menu");
              });
            }
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
            await waitFor(() => {
              if (document.activeElement !== itemEl("font")) throw new Error("waiting for focus return");
            });
          },
          PICK_SERIF: async () => {
            const serif = screen.getByRole("menuitem", { name: "Serif" });
            await userEvent.click(serif);
            await waitFor(() => {
              if (document.activeElement !== itemEl("font")) throw new Error("waiting for focus return");
            });
          },
          LEAVE: async () => {
            outsideEl().focus();
            await nextTick();
          },
          SET_GROUP_DISABLED: async ({ disabled }) => {
            groupDisabled.value = disabled;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): ToolbarObservation => {
          const bar = view.container.querySelector('[role="toolbar"]')!;
          const menuOpen = screen.queryByRole("menu", { name: "Font" }) !== null;
          const controls = FOCUSABLE_ITEMS.map((key) => itemEl(key));
          const tabStops = controls.filter((el) => el.tabIndex === 0).map((el) => keyOfElement(el) ?? "");
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const inToolbar = active !== null && bar.contains(active) && controls.includes(active);
          const focusedItem = inToolbar ? (keyOfElement(active) ?? null) : null;
          return {
            state: menuOpen ? "menu" : focusedItem !== null ? "toolbar" : "outside",
            boldPressed: itemEl("bold").getAttribute("aria-pressed") === "true",
            tabStops,
            focusedItem: menuOpen ? null : focusedItem,
            lastFont: lastFont.value,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): ToolbarObservation => {
      const { boldPressed, focused, remembered, lastFont } = snapshot.context;
      const inMenu = snapshot.matches("menu");
      const inToolbar = snapshot.matches("toolbar");
      const stop = remembered ?? FOCUSABLE_ITEMS[0];
      return {
        state: inMenu ? "menu" : inToolbar ? "toolbar" : "outside",
        boldPressed,
        tabStops: [stop],
        focusedItem: inToolbar ? (focused ?? null) : null,
        lastFont,
      };
    },
  });
}

describe("JokiToolbar model-based tests", () => {
  test("covers roving across toggle, disabled focusable, non-focusable skip, menu open/close, and group disabled", async () => {
    const { coverage } = await testPaths(toolbarModel, {
      samples: 1,
      events: {
        FOCUS_ITEM: [
          { case: "bold", generate: fc.constant({ item: "bold" as const }) },
          { case: "font", generate: fc.constant({ item: "font" as const }) },
        ],
        SET_GROUP_DISABLED: [
          { case: "lock", generate: fc.constant({ disabled: true }) },
          { case: "unlock", generate: fc.constant({ disabled: false }) },
        ],
      },
      cover: {
        requirements: {
          "roving skips non-focusable disabled, visits focusable disabled, and toggles Bold": [
            ({ event }) => event.type === "FOCUS_ITEM" && event.item === "bold",
            ({ event }) => event.type === "SPACE",
            ({ event }) => event.type === "ARROW_RIGHT",
            ({ event, snapshots }) => event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.focused === "redo",
            ({ event, snapshots }) => event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.focused === "font",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ARROW_LEFT",
          ],
          "menu opens on ArrowDown, closes on Escape and selection, and refuses opening when group disabled": [
            ({ event }) => event.type === "FOCUS_ITEM" && event.item === "font",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "PICK_SERIF",
            ({ event }) => event.type === "SET_GROUP_DISABLED" && event.disabled === true,
            ({ event, snapshots }) => event.type === "ARROW_DOWN" && snapshots.at(-1)!.matches("toolbar"),
            ({ event }) => event.type === "LEAVE",
          ],
        },
      },
      sut: createToolbarSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random keyboard, menu, and dynamic group-disabled interleavings preserve single tab stop and focus invariants", async () => {
    const { coverage } = await propertyTest(toolbarModel, {
      seed: 2040,
      numRuns: 14,
      maxCommands: 10,
      events: {
        FOCUS_ITEM: {
          generate: fc.record({ item: fc.constantFrom<ToolbarItemKey>(...FOCUSABLE_ITEMS) }),
          offModel: "unsendable" as const,
        },
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" as const },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" as const },
        HOME: { generate: fc.constant({}), offModel: "unsendable" as const },
        END: { generate: fc.constant({}), offModel: "unsendable" as const },
        SPACE: { generate: fc.constant({}), offModel: "unsendable" as const },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" as const },
        ESCAPE: { generate: fc.constant({}), offModel: "unsendable" as const },
        PICK_SERIF: { generate: fc.constant({}), offModel: "unsendable" as const },
        LEAVE: { generate: fc.constant({}), offModel: "unsendable" as const },
        SET_GROUP_DISABLED: fc.record({ disabled: fc.boolean() }),
      },
      sut: createToolbarSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
