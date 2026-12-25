import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledTimeline, { type ControlledEvent } from "./fixtures/ControlledTimeline.vue";
import { INITIAL_KEYS, timelineModel, type TimelineItemKey } from "./timeline.model.ts";

interface TimelineObservation {
  readonly state: "outside" | "focused";
  readonly role: string | null;
  readonly order: readonly string[];
  readonly first: string | null;
  readonly last: string | null;
  readonly tabStops: readonly string[];
  readonly focusedItem: string | null;
  readonly currentStep: string | null;
  readonly positions: readonly (string | null)[];
  readonly countVar: string;
}

const META: Readonly<Record<TimelineItemKey, { readonly title: string; readonly time: string }>> = {
  confirmed: { title: "Payment confirmed", time: "Oct 31" },
  placed: { title: "Order placed", time: "Nov 1" },
  packed: { title: "Packed", time: "Nov 2" },
  shipped: { title: "Shipped", time: "Nov 3" },
  delivered: { title: "Delivered", time: "Nov 5" },
};

function buildEvents(
  order: readonly TimelineItemKey[],
  current: TimelineItemKey | null,
): ControlledEvent[] {
  const currentIdx = current === null ? -1 : order.indexOf(current);
  return order.map((value, index) => ({
    value,
    title: META[value].title,
    time: META[value].time,
    status:
      currentIdx === -1
        ? "complete"
        : index < currentIdx
          ? "complete"
          : index === currentIdx
            ? "current"
            : "upcoming",
  }));
}

function createTimelineSut() {
  return createSut(timelineModel, {
    create: () => {
      const order = shallowRef<readonly TimelineItemKey[]>([...INITIAL_KEYS]);
      const current = shallowRef<TimelineItemKey | null>("shipped");
      const feed = shallowRef(false);
      const events = shallowRef<readonly ControlledEvent[]>(buildEvents(order.value, current.value));

      const sync = () => {
        events.value = buildEvents(order.value, current.value);
      };

      let focusTimeline: ((value?: string) => void) | undefined;

      const view = render(
        withProps(ControlledTimeline, () => ({
          events: events.value,
          feed: feed.value,
          loop: true,
          onReady: (api: { readonly focus: (value?: string) => void }) => {
            focusTimeline = api.focus;
          },
        })),
      );

      const itemEl = (key: TimelineItemKey) =>
        view.container.querySelector<HTMLElement>(`[data-value="${key}"]`);
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_ITEM: async ({ item }) => {
            itemEl(item)?.focus();
            await nextTick();
          },
          PROGRAMMATIC_FOCUS: async ({ item }) => {
            focusTimeline?.(item);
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
          PAGE_DOWN: async () => {
            await userEvent.keyboard("{PageDown}");
          },
          PAGE_UP: async () => {
            await userEvent.keyboard("{PageUp}");
          },
          PREPEND_CONFIRMED: async () => {
            if (!order.value.includes("confirmed")) {
              order.value = ["confirmed", ...order.value];
              sync();
            }
          },
          REVERSE: async () => {
            order.value = [...order.value].reverse();
            sync();
          },
          ADVANCE_CURRENT: async () => {
            const idx = current.value === null ? -1 : order.value.indexOf(current.value);
            current.value = idx === -1 ? (order.value[0] ?? null) : (order.value[idx + 1] ?? null);
            sync();
          },
          SET_FEED: async ({ feed: next }) => {
            feed.value = next;
          },
          LEAVE: async () => {
            outsideEl().focus();
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): TimelineObservation => {
          const root = view.container.querySelector<HTMLElement>('[role="list"], [role="feed"]')!;
          const itemEls = [...root.querySelectorAll<HTMLElement>("[data-value]")];
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const focusedEl = active !== null && itemEls.includes(active) ? active : null;
          const currentEl = itemEls.find((el) => el.getAttribute("aria-current") === "step");
          return {
            state: focusedEl !== null ? "focused" : "outside",
            role: root.getAttribute("role"),
            order: itemEls.map((el) => el.dataset.value ?? ""),
            first: itemEls.find((el) => el.hasAttribute("data-first"))?.dataset.value ?? null,
            last: itemEls.find((el) => el.hasAttribute("data-last"))?.dataset.value ?? null,
            tabStops: itemEls
              .filter((el) => el.getAttribute("tabindex") === "0")
              .map((el) => el.dataset.value ?? ""),
            focusedItem: focusedEl?.dataset.value ?? null,
            currentStep: currentEl?.dataset.value ?? null,
            positions: itemEls.map((el) => el.getAttribute("aria-posinset")),
            countVar: root.style.getPropertyValue("--joki-timeline-count"),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): TimelineObservation => {
      const { order, current, feed, focused, remembered } = snapshot.context;
      const stop =
        remembered !== null && order.includes(remembered)
          ? remembered
          : current !== null && order.includes(current)
            ? current
            : order[0]!;
      return {
        state: snapshot.matches("focused") ? "focused" : "outside",
        role: feed ? "feed" : "list",
        order,
        first: order[0] ?? null,
        last: order[order.length - 1] ?? null,
        tabStops: [stop],
        focusedItem: snapshot.matches("focused") ? focused : null,
        currentStep: current !== null && order.includes(current) ? current : null,
        positions: order.map((_, index) => (feed ? String(index + 1) : null)),
        countVar: String(order.length),
      };
    },
  });
}

describe("JokiTimeline model-based tests", () => {
  test("covers roving arrows, Home/End, PageDown/PageUp in feed vs list, prepend, reverse, and current advance", async () => {
    const { coverage } = await testPaths(timelineModel, {
      samples: 1,
      events: {
        FOCUS_ITEM: [
          { case: "placed", generate: fc.constant({ item: "placed" as const }) },
          { case: "packed", generate: fc.constant({ item: "packed" as const }) },
        ],
        PROGRAMMATIC_FOCUS: [
          { case: "shipped", generate: fc.constant({ item: "shipped" as const }) },
        ],
        SET_FEED: [
          { case: "feed", generate: fc.constant({ feed: true }) },
          { case: "list", generate: fc.constant({ feed: false }) },
        ],
      },
      cover: {
        requirements: {
          "advancing current before focus moves tab stop, then arrow/Home/End roving and prepend/reverse update marks": [
            ({ event }) => event.type === "ADVANCE_CURRENT",
            ({ event }) => event.type === "FOCUS_ITEM" && event.item === "placed",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "PREPEND_CONFIRMED",
            ({ event }) => event.type === "LEAVE",
            ({ event }) => event.type === "REVERSE",
            ({ event }) => event.type === "FOCUS_ITEM" && event.item === "packed",
            ({ event }) => event.type === "FOCUS_ITEM" && event.item === "placed",
            ({ event }) => event.type === "PROGRAMMATIC_FOCUS" && event.item === "shipped",
            ({ event }) => event.type === "LEAVE",
          ],
          "feed mode enables PageDown/PageUp and updates aria-posinset while list mode ignores PageDown": [
            ({ event, snapshots }) =>
              event.type === "PROGRAMMATIC_FOCUS" &&
              event.item === "shipped" &&
              snapshots.at(-2)!.matches("outside"),
            ({ event }) => event.type === "PAGE_DOWN",
            ({ event }) => event.type === "SET_FEED" && event.feed === true,
            ({ event }) => event.type === "PAGE_DOWN",
            ({ event }) => event.type === "PAGE_UP",
            ({ event }) => event.type === "SET_FEED" && event.feed === false,
          ],
        },
      },
      sut: createTimelineSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random keyboard, reorder, status-advance, and feed-toggle interleavings preserve timeline invariants", async () => {
    const { coverage } = await propertyTest(timelineModel, {
      seed: 2070,
      numRuns: 14,
      maxCommands: 10,
      events: {
        FOCUS_ITEM: {
          generate: fc.record({ item: fc.constantFrom<TimelineItemKey>(...INITIAL_KEYS) }),
          offModel: "unsendable" as const,
        },
        PROGRAMMATIC_FOCUS: {
          generate: fc.record({ item: fc.constantFrom<TimelineItemKey>(...INITIAL_KEYS) }),
          offModel: "unsendable" as const,
        },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" as const },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" as const },
        HOME: { generate: fc.constant({}), offModel: "unsendable" as const },
        END: { generate: fc.constant({}), offModel: "unsendable" as const },
        PAGE_DOWN: { generate: fc.constant({}), offModel: "unsendable" as const },
        PAGE_UP: { generate: fc.constant({}), offModel: "unsendable" as const },
        PREPEND_CONFIRMED: fc.constant({}),
        REVERSE: { generate: fc.constant({}), offModel: "unsendable" as const },
        ADVANCE_CURRENT: fc.constant({}),
        SET_FEED: fc.record({ feed: fc.boolean() }),
        LEAVE: { generate: fc.constant({}), offModel: "unsendable" as const },
      },
      sut: createTimelineSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
