import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledFiles from "./fixtures/ControlledFiles.vue";
import { sortExpanded, tabStopOf, treeModel, visibleRows } from "./tree.model.ts";

const LABEL_TO_VALUE = new Map<string, string>([
  ["Source", "src"],
  ["Library", "lib"],
  ["Main", "js"],
  ["Tests", "test"],
  ["Docs", "docs"],
  ["Intro", "intro"],
  ["Locked", "lock"],
  ["Readme", "readme"],
]);

function valueOfTreeItem(element: Element | null): string | null {
  if (!(element instanceof HTMLElement) || element.getAttribute("role") !== "treeitem") return null;
  return LABEL_TO_VALUE.get(element.getAttribute("aria-label") ?? "") ?? null;
}

interface TreeObservation {
  readonly state: "outside" | "focused";
  readonly focusedValue: string | null;
  readonly tabStops: readonly string[];
  readonly visibleValues: readonly string[];
  readonly expanded: readonly string[];
  readonly selection: string | null;
}

function createTreeSut() {
  return createSut(treeModel, {
    create: () => {
      const selection = shallowRef<string | string[] | null>(null);
      const expanded = shallowRef<string[]>([]);
      const view = render(
        withProps(ControlledFiles, () => ({
          modelValue: selection.value,
          "onUpdate:modelValue": (next: string | string[] | null) => {
            selection.value = next;
          },
          expanded: expanded.value,
          "onUpdate:expanded": (next: string[]) => {
            expanded.value = next;
          },
        })),
      );

      const treeEl = () => screen.getByRole("tree", { name: "Files" });
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_STOP: async () => {
            const stop = treeEl().querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')!;
            stop.focus();
            await nextTick();
          },
          BLUR: async () => {
            outsideEl().focus();
            await nextTick();
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          HOME: async () => {
            await userEvent.keyboard("{Home}");
          },
          END: async () => {
            await userEvent.keyboard("{End}");
          },
          ARROW_RIGHT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_LEFT: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          EXPAND_SIBLINGS: async () => {
            await userEvent.keyboard("*");
          },
          EXTERNAL_COLLAPSE: async () => {
            expanded.value = [];
            await nextTick();
          },
          EXTERNAL_EXPAND_DEEP: async () => {
            expanded.value = ["src", "lib"];
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): TreeObservation => {
          const items = [...treeEl().querySelectorAll<HTMLElement>('[role="treeitem"]')];
          const active = document.activeElement;
          const inTree = treeEl().contains(active);
          const tabStops = items
            .filter((el) => el.tabIndex === 0)
            .map((el) => valueOfTreeItem(el) ?? "");
          const visibleValues = items.map((el) => valueOfTreeItem(el) ?? "");
          return {
            state: inTree ? "focused" : "outside",
            focusedValue: inTree ? valueOfTreeItem(active) : null,
            tabStops,
            visibleValues,
            expanded: sortExpanded(expanded.value),
            selection: typeof selection.value === "string" ? selection.value : null,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): TreeObservation => {
      const { active, expanded, selection } = snapshot.context;
      const focused = snapshot.matches("focused");
      return {
        state: focused ? "focused" : "outside",
        focusedValue: focused ? (active ?? null) : null,
        tabStops: [tabStopOf(expanded, active, selection)],
        visibleValues: visibleRows(expanded).map((row) => row.item.value),
        expanded: sortExpanded(expanded),
        selection,
      };
    },
  });
}

describe("JokiTree model-based tests", () => {
  test("covers external collapse while focused vs outside and re-entry on ancestor tab stop", async () => {
    const { coverage } = await testPaths(treeModel, {
      serializeState: (snapshot) =>
        JSON.stringify({
          value: snapshot.value,
          active: snapshot.context.active,
          expanded: snapshot.context.expanded,
        }),
      stopWhen: (snapshot) => snapshot.context.selection !== null,
      cover: {
        maxStepsPerPath: 16,
        requirements: {
          "collapse while focused on nested descendant moves DOM focus to visible ancestor": ({ event, snapshots }) =>
            event.type === "EXTERNAL_COLLAPSE" &&
            snapshots[0]!.matches("focused") &&
            snapshots[0]!.context.active === "js" &&
            snapshots.at(-1)!.context.active === "src",
          "collapse while outside updates tab stop without stealing focus, then re-entry lands on ancestor": [
            ({ event, snapshots }) =>
              event.type === "EXTERNAL_COLLAPSE" &&
              snapshots[0]!.matches("outside") &&
              snapshots[0]!.context.active === "js" &&
              snapshots.at(-1)!.context.active === "src",
            ({ event, snapshots }) =>
              event.type === "FOCUS_STOP" && snapshots.at(-1)!.context.active === "src",
          ],
        },
      },
      sut: createTreeSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("covers nested branch navigation, Home/End, sibling expansion, and disabled item selection", async () => {
    const { coverage } = await testPaths(treeModel, {
      serializeState: (snapshot) =>
        JSON.stringify({
          value: snapshot.value,
          active: snapshot.context.active,
          expanded: snapshot.context.expanded,
          hasSelection: snapshot.context.selection !== null,
        }),
      cover: {
        maxStepsPerPath: 16,
        requirements: {
          "ArrowRight expands branch then enters child, ArrowLeft returns and collapses": [
            ({ event }) => event.type === "ARROW_RIGHT",
            ({ event }) => event.type === "ARROW_RIGHT",
            ({ event }) => event.type === "ARROW_LEFT",
            ({ event }) => event.type === "ARROW_LEFT",
          ],
          "disabled item ignores Space and Enter selection": [
            ({ event, snapshots }) =>
              event.type === "SPACE" && snapshots[0]!.context.active === "lock",
            ({ event, snapshots }) =>
              event.type === "ENTER" && snapshots[0]!.context.active === "lock",
          ],
          "End, ArrowUp, Home, and asterisk expand sibling branches": [
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "EXPAND_SIBLINGS",
          ],
        },
      },
      sut: createTreeSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores BLUR while already outside the tree", async () => {
    await testPaths(treeModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        BLUR: true,
      },
      sut: createTreeSut(),
    });
  });

  test("random interleavings of focus, navigation, branch toggles, blur, and external collapse match the model", async () => {
    const { coverage } = await propertyTest(treeModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 12,
      events: {
        FOCUS_STOP: { generate: fc.constant({}), offModel: "unsendable" },
        BLUR: { generate: fc.constant({}), offModel: "ignored" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        EXPAND_SIBLINGS: { generate: fc.constant({}), offModel: "unsendable" },
        EXTERNAL_COLLAPSE: fc.constant({}),
        EXTERNAL_EXPAND_DEEP: fc.constant({}),
      },
      sut: createTreeSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
