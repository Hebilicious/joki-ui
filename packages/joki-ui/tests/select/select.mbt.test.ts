import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import SelectField, { type SelectOption } from "./fixtures/SelectField.vue";
import {
  filteredRegions,
  PRESETS,
  searchableSelectModel,
  selectModel,
  type PresetName,
  type RegionValue,
} from "./select.model.ts";

interface SelectObservation {
  readonly open: boolean;
  readonly chosen: RegionValue;
  readonly triggerLabel: string;
  readonly expanded: string | null;
  readonly activeLabel: string | null;
  readonly selectedLabel: string | null;
  readonly focusOnTrigger: boolean;
}

function createSelectSut() {
  return createSut(selectModel, {
    create: () => {
      const options = shallowRef<readonly SelectOption[]>(PRESETS.full);
      const chosen = shallowRef<RegionValue>("calpheon");
      const view = render(
        withProps(SelectField, () => ({
          options: options.value,
          label: "Region",
          searchable: false,
          modelValue: chosen.value,
          "onUpdate:modelValue": (next: string) => {
            chosen.value = next as RegionValue;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("combobox", { name: "Region" });

      return {
        events: {
          OPEN_CLICK: async () => {
            await userEvent.click(triggerEl());
          },
          OPEN_ARROW_DOWN: async () => {
            triggerEl().focus();
            await userEvent.keyboard("{ArrowDown}");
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
          OPTIONS_CHANGED: async ({ preset }) => {
            options.value = PRESETS[preset];
            await nextTick();
          },
          COMMIT_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          MODEL_SET: async ({ value }) => {
            chosen.value = value;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): SelectObservation => {
          const trigger = triggerEl();
          const listbox = screen.queryByRole("listbox");
          const activeId = trigger.getAttribute("aria-activedescendant");
          const activeEl = activeId ? document.getElementById(activeId) : null;
          const selectedEl = listbox?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ?? null;
          return {
            open: listbox !== null,
            chosen: chosen.value,
            triggerLabel: trigger.textContent?.trim() ?? "",
            expanded: trigger.getAttribute("aria-expanded"),
            activeLabel: activeEl?.textContent?.trim() ?? null,
            selectedLabel: selectedEl?.textContent?.trim() ?? null,
            focusOnTrigger: document.activeElement === trigger,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): SelectObservation => {
      const { preset, chosen, active, focusOnTrigger } = snapshot.context;
      const isOpen = snapshot.matches("open");
      const options = PRESETS[preset];
      const chosenOption = options.find((option) => option.value === chosen);
      const activeOption = isOpen && active >= 0 ? options[active] : undefined;
      return {
        open: isOpen,
        chosen,
        triggerLabel: chosenOption?.label ?? "",
        expanded: isOpen ? "true" : "false",
        activeLabel: activeOption?.label ?? null,
        selectedLabel: isOpen ? (chosenOption?.label ?? null) : null,
        focusOnTrigger,
      };
    },
  });
}

function createSearchableSelectSut() {
  return createSut(searchableSelectModel, {
    create: () => {
      const chosen = shallowRef<RegionValue>("calpheon");
      const view = render(
        withProps(SelectField, () => ({
          options: PRESETS.full,
          label: "Region",
          searchable: true,
          modelValue: chosen.value,
          "onUpdate:modelValue": (next: string) => {
            chosen.value = next as RegionValue;
          },
        })),
      );
      const triggerEl = () => screen.getByRole("button", { name: "Region" });
      const searchEl = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search Region" });

      return {
        events: {
          OPEN: async () => {
            await userEvent.click(triggerEl());
          },
          FILTER: async ({ query }) => {
            const input = searchEl();
            await userEvent.clear(input);
            if (query !== "") await userEvent.type(input, query);
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          COMMIT_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: () => {
          const open = screen.queryByRole("listbox") !== null;
          const activeId = open ? searchEl().getAttribute("aria-activedescendant") : null;
          const activeEl = activeId ? document.getElementById(activeId) : null;
          const active = document.activeElement;
          const focus =
            open && active === searchEl()
              ? "search"
              : active === triggerEl()
                ? "trigger"
                : "initial";
          return {
            open,
            chosen: chosen.value,
            activeLabel: activeEl?.textContent?.trim() ?? null,
            visibleCount: open ? screen.queryAllByRole("option").length : 0,
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot) => {
      const isOpen = snapshot.matches("open");
      const visible = filteredRegions(snapshot.context.query);
      const activeOption = isOpen && snapshot.context.active >= 0 ? visible[snapshot.context.active] : undefined;
      return {
        open: isOpen,
        chosen: snapshot.context.chosen,
        activeLabel: activeOption?.label ?? null,
        visibleCount: isOpen ? visible.length : 0,
        focus: snapshot.context.focus,
      };
    },
  });
}

describe("JokiSelect model-based tests", () => {
  test("covers OPTIONS_CHANGED while open/navigated, keeping active when enabled, falling back, and all-disabled commit", async () => {
    const { coverage } = await testPaths(selectModel, {
      samples: 1,
      events: {
        OPTIONS_CHANGED: [
          { case: "trimmed", generate: fc.constant({ preset: "trimmed" as const }) },
          { case: "allDisabled", generate: fc.constant({ preset: "allDisabled" as const }) },
        ],
        MODEL_SET: [{ case: "mediah", generate: fc.constant({ value: "mediah" as const }) }],
      },
      cover: {
        requirements: {
          "navigate to Mediah then OPTIONS_CHANGED trims active index back to first enabled": [
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event, snapshots }) =>
              event.type === "OPTIONS_CHANGED" &&
              event.preset === "trimmed" &&
              snapshots[0]!.context.active === 3 &&
              snapshots.at(-1)!.context.active === 0,
          ],
          "OPTIONS_CHANGED keeps active when index remains enabled": ({ event, snapshots }) =>
            event.type === "OPTIONS_CHANGED" &&
            snapshots[0]!.matches("open") &&
            snapshots[0]!.context.active >= 0 &&
            snapshots[0]!.context.active === snapshots.at(-1)!.context.active &&
            snapshots[0]!.context.preset !== snapshots.at(-1)!.context.preset,
          "OPTIONS_CHANGED to all-disabled clears active and Enter keeps previous choice": [
            ({ event }) => event.type === "OPTIONS_CHANGED" && event.preset === "allDisabled",
            ({ event, snapshots }) =>
              event.type === "COMMIT_ENTER" &&
              snapshots[0]!.context.active === -1 &&
              snapshots[0]!.context.chosen === snapshots.at(-1)!.context.chosen,
          ],
          "OPTIONS_CHANGED while closed does not open listbox": ({ event, snapshots }) =>
            event.type === "OPTIONS_CHANGED" && snapshots[0]!.matches("closed"),
        },
      },
      sut: createSelectSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("covers keyboard/click opening, Home/End/Arrow navigation, Enter commit, Escape cancel, and controlled v-model", async () => {
    const { coverage } = await testPaths(selectModel, {
      samples: 1,
      events: {
        OPTIONS_CHANGED: [{ case: "trimmed", generate: fc.constant({ preset: "trimmed" as const }) }],
        MODEL_SET: [{ case: "balenos", generate: fc.constant({ value: "balenos" as const }) }],
      },
      cover: {
        requirements: {
          "open via ArrowDown, navigate past disabled option, commit with Enter": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "COMMIT_ENTER",
          ],
          "open via click, jump End, ArrowUp, Home, Escape": [
            ({ event }) => event.type === "OPEN_CLICK",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ESCAPE",
          ],
          "controlled v-model update while open": ({ event, snapshots }) =>
            event.type === "MODEL_SET" && snapshots[0]!.matches("open"),
          "controlled v-model update while closed": ({ event, snapshots }) =>
            event.type === "MODEL_SET" && snapshots[0]!.matches("closed"),
        },
      },
      sut: createSelectSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores Escape while closed", async () => {
    await testPaths(selectModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      cases: {
        OPTIONS_CHANGED: [{ preset: "trimmed" }],
        MODEL_SET: [{ value: "mediah" }],
      },
      checkUnhandled: {
        ESCAPE: true,
      },
      sut: createSelectSut(),
    });
  });

  test("searchable select stays consistent across live typing filters, navigation, Enter, and Escape", async () => {
    const { coverage } = await testPaths(searchableSelectModel, {
      samples: 1,
      events: {
        FILTER: [
          { case: "me", generate: fc.constant({ query: "me" as const }) },
          { case: "kam", generate: fc.constant({ query: "kam" as const }) },
          { case: "empty", generate: fc.constant({ query: "" as const }) },
        ],
      },
      cover: {
        requirements: {
          "filter to Mediah and commit": [
            ({ event }) => event.type === "OPEN",
            ({ event }) => event.type === "FILTER" && event.query === "me",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "COMMIT_ENTER",
          ],
          "filter to disabled-only option and Enter keeps current choice": [
            ({ event }) => event.type === "FILTER" && event.query === "kam",
            ({ event }) => event.type === "COMMIT_ENTER",
          ],
          "filter then Escape cancels and resets query on next open": [
            ({ event }) => event.type === "FILTER" && event.query === "me",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "OPEN",
          ],
        },
      },
      sut: createSearchableSelectSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of navigation, OPTIONS_CHANGED, commits, escapes, and v-model updates match the model", async () => {
    const { coverage } = await propertyTest(selectModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        OPEN_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        OPTIONS_CHANGED: {
          generate: fc.record({
            preset: fc.constantFrom<PresetName>("full", "trimmed", "disableFirstTwo", "allDisabled"),
          }),
        },
        COMMIT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: {
          generate: fc.record({
            value: fc.constantFrom<RegionValue>("balenos", "calpheon", "mediah", "valencia"),
          }),
        },
      },
      sut: createSelectSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
