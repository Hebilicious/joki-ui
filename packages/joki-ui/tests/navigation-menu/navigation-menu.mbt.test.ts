import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import SiteNavMenu from "./fixtures/SiteNavMenu.vue";
import { navigationMenuModel, type NavTriggerKey, type TopLevelStop } from "./navigation-menu.model.ts";

interface NavObservation {
  readonly state: "closed" | "open";
  readonly openValue: NavTriggerKey | null;
  readonly expandedTriggers: readonly NavTriggerKey[];
  readonly focusedArea: "outside" | TopLevelStop | `panel:${NavTriggerKey}`;
}

const TRIGGER_LABELS: Readonly<Record<NavTriggerKey, string>> = {
  products: "Products",
  guides: "Guides",
};

const PANEL_FIRST_LINK: Readonly<Record<NavTriggerKey, string>> = {
  products: "Analytics",
  guides: "Quickstart",
};

function createNavMenuSut() {
  return createSut(navigationMenuModel, {
    create: async () => {
      await userEvent.unhover(document.body);
      const model = shallowRef<string | null>(null);
      const view = render(
        withProps(SiteNavMenu, () => ({
          modelValue: model.value,
          delay: 0,
          closeDelay: 0,
          disabledTrigger: true,
          "onUpdate:modelValue": (next: string | null) => {
            model.value = next;
          },
        })),
      );

      const triggerEl = (key: NavTriggerKey) => screen.getByRole("button", { name: TRIGGER_LABELS[key] });
      const pricingLink = () => screen.getByRole("link", { name: "Pricing" });
      const outsideEl = () => screen.getByRole("button", { name: "After" });
      const topEl = (item: TopLevelStop) => (item === "pricing" ? pricingLink() : triggerEl(item));

      return {
        events: {
          CLICK_TRIGGER: async ({ value }) => {
            await userEvent.click(triggerEl(value));
          },
          HOVER_TRIGGER: async ({ value }) => {
            const el = triggerEl(value);
            const rect = el.getBoundingClientRect();
            el.dispatchEvent(
              new PointerEvent("pointerenter", {
                pointerType: "mouse",
                clientX: rect.left + rect.width / 2,
                clientY: rect.top + rect.height / 2,
                bubbles: false,
              }),
            );
            await nextTick();
          },
          HOVER_LEAVE: async () => {
            const openKey = model.value as NavTriggerKey | null;
            if (openKey !== null) {
              const el = triggerEl(openKey);
              const outside = outsideEl();
              const outRect = outside.getBoundingClientRect();
              el.dispatchEvent(
                new PointerEvent("pointerleave", {
                  pointerType: "mouse",
                  clientX: outRect.left + outRect.width / 2,
                  clientY: outRect.top + outRect.height / 2,
                  relatedTarget: outside,
                  bubbles: false,
                }),
              );
            }
            await nextTick();
          },
          FOCUS_TOP: async ({ item }) => {
            topEl(item).focus();
            await nextTick();
          },
          ARROW_NEXT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_PREV: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          HOME: async () => {
            await userEvent.keyboard("{Home}");
          },
          END: async () => {
            await userEvent.keyboard("{End}");
          },
          ARROW_DOWN_ENTER: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          CLICK_PANEL_LINK: async () => {
            const openKey = model.value as NavTriggerKey | null;
            if (openKey !== null) {
              await userEvent.click(screen.getByRole("link", { name: PANEL_FIRST_LINK[openKey] }));
            }
          },
          OUTSIDE_PRESS: async () => {
            await userEvent.click(outsideEl());
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): NavObservation => {
          const products = triggerEl("products");
          const guides = triggerEl("guides");
          const pricing = pricingLink();
          const expandedTriggers: NavTriggerKey[] = [];
          if (products.getAttribute("aria-expanded") === "true") expandedTriggers.push("products");
          if (guides.getAttribute("aria-expanded") === "true") expandedTriggers.push("guides");

          const active = document.activeElement;
          let focusedArea: NavObservation["focusedArea"] = "outside";
          if (active === products) focusedArea = "products";
          else if (active === guides) focusedArea = "guides";
          else if (active === pricing) focusedArea = "pricing";
          else if (active instanceof HTMLElement) {
            const panel = active.closest("[data-joki-nav-content]");
            if (panel !== null) {
              if (panel.id.endsWith("products")) focusedArea = "panel:products";
              else if (panel.id.endsWith("guides")) focusedArea = "panel:guides";
            }
          }

          const openValue = (model.value as NavTriggerKey | null) ?? null;
          return {
            state: openValue === null ? "closed" : "open",
            openValue,
            expandedTriggers,
            focusedArea,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): NavObservation => {
      const { openValue, focus } = snapshot.context;
      const focusedArea: NavObservation["focusedArea"] =
        focus.kind === "outside"
          ? "outside"
          : focus.kind === "top"
            ? focus.item
            : `panel:${focus.item}`;
      return {
        state: openValue === null ? "closed" : "open",
        openValue,
        expandedTriggers: openValue === null ? [] : [openValue],
        focusedArea,
      };
    },
  });
}

describe("JokiNavigationMenu model-based tests", () => {
  test("covers hover-to-click upgrade, non-wrapping arrows, ArrowDown panel entry, Escape focus return, link close, and v-model sync", async () => {
    const { coverage } = await testPaths(navigationMenuModel, {
      samples: 1,
      events: {
        CLICK_TRIGGER: [
          { case: "products", generate: fc.constant({ value: "products" as const }) },
          { case: "guides", generate: fc.constant({ value: "guides" as const }) },
        ],
        HOVER_TRIGGER: [
          { case: "products", generate: fc.constant({ value: "products" as const }) },
          { case: "guides", generate: fc.constant({ value: "guides" as const }) },
        ],
        FOCUS_TOP: [
          { case: "products", generate: fc.constant({ item: "products" as const }) },
          { case: "pricing", generate: fc.constant({ item: "pricing" as const }) },
        ],
        MODEL_SET: [
          { case: "products", generate: fc.constant({ value: "products" as const }) },
          { case: "null", generate: fc.constant({ value: null }) },
        ],
      },
      cover: {
        requirements: {
          "hover opens, clicking same trigger upgrades opener so hover leave keeps it open, second click closes": [
            ({ event }) => event.type === "HOVER_TRIGGER" && event.value === "products",
            ({ event }) => event.type === "CLICK_TRIGGER" && event.value === "products",
            ({ event, snapshots }) =>
              event.type === "HOVER_LEAVE" && snapshots.at(-1)!.context.openValue === "products",
            ({ event, snapshots }) =>
              event.type === "CLICK_TRIGGER" &&
              event.value === "products" &&
              snapshots.at(-1)!.context.openValue === null,
          ],
          "hover opens and Escape closes while preserving outside focus": [
            ({ event, snapshots }) =>
              event.type === "HOVER_TRIGGER" &&
              event.value === "products" &&
              snapshots[0]!.context.focus.kind === "outside",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.context.openValue === null &&
              snapshots.at(-1)!.context.focus.kind === "outside",
          ],
          "hover opens and hover leave closes": [
            ({ event }) => event.type === "HOVER_TRIGGER" && event.value === "products",
            ({ event, snapshots }) =>
              event.type === "HOVER_LEAVE" && snapshots.at(-1)!.context.openValue === null,
          ],
          "non-wrapping arrows stop at ends, ArrowDown opens panel and focuses inside, Escape returns focus to trigger": [
            ({ event }) => event.type === "FOCUS_TOP" && event.item === "products",
            ({ event }) => event.type === "ARROW_PREV",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "ARROW_NEXT",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ARROW_DOWN_ENTER",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.context.openValue === null &&
              snapshots.at(-1)!.context.focus.kind === "top",
          ],
          "clicking link inside panel closes menu": [
            ({ event }) => event.type === "CLICK_TRIGGER" && event.value === "guides",
            ({ event }) => event.type === "CLICK_PANEL_LINK",
          ],
          "outside press closes open panel": [
            ({ event }) => event.type === "CLICK_TRIGGER" && event.value === "products",
            ({ event }) => event.type === "OUTSIDE_PRESS",
          ],
          "v-model opens and closes externally": [
            ({ event }) => event.type === "MODEL_SET" && event.value === "products",
            ({ event }) => event.type === "MODEL_SET" && event.value === null,
          ],
        },
      },
      sut: createNavMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });

    const { coverage: switchCoverage } = await testPaths(navigationMenuModel, {
      samples: 1,
      events: {
        FOCUS_TOP: [{ case: "products", generate: fc.constant({ item: "products" as const }) }],
        MODEL_SET: [
          { case: "guides", generate: fc.constant({ value: "guides" as const }) },
          { case: "null", generate: fc.constant({ value: null }) },
        ],
      },
      cover: {
        requirements: {
          "switching v-model from inside an open panel keeps the new item open and returns focus to the previous trigger": [
            ({ event }) => event.type === "FOCUS_TOP" && event.item === "products",
            ({ event }) => event.type === "ARROW_DOWN_ENTER",
            ({ event, snapshots }) => {
              const last = snapshots.at(-1)!.context;
              return (
                event.type === "MODEL_SET" &&
                event.value === "guides" &&
                last.openValue === "guides" &&
                last.focus.kind === "top" &&
                last.focus.item === "products"
              );
            },
          ],
        },
      },
      sut: createNavMenuSut(),
    });

    assertTestCoverage(switchCoverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of clicks, hover, arrows, Escape, links, outside presses, and v-model match the model", async () => {
    const { coverage } = await propertyTest(navigationMenuModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        CLICK_TRIGGER: fc.record({ value: fc.constantFrom<NavTriggerKey>("products", "guides") }),
        HOVER_TRIGGER: fc.record({ value: fc.constantFrom<NavTriggerKey>("products", "guides") }),
        HOVER_LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        FOCUS_TOP: fc.record({ item: fc.constantFrom<TopLevelStop>("products", "guides", "pricing") }),
        ARROW_NEXT: { generate: fc.constant({}), offModel: "ignored" },
        ARROW_PREV: { generate: fc.constant({}), offModel: "ignored" },
        HOME: { generate: fc.constant({}), offModel: "ignored" },
        END: { generate: fc.constant({}), offModel: "ignored" },
        ARROW_DOWN_ENTER: { generate: fc.constant({}), offModel: "ignored" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_PANEL_LINK: { generate: fc.constant({}), offModel: "unsendable" },
        OUTSIDE_PRESS: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: fc.record({ value: fc.constantFrom<NavTriggerKey | null>("products", "guides", null) }),
      },
      sut: createNavMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
