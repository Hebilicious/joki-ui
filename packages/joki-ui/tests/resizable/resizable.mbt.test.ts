import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { createResizableController } from "../../src/index.js";
import ResizableMbt from "./fixtures/ResizableMbt.vue";
import {
  expectedBounds,
  isHandleEnabled,
  isPanelACollapsed,
  resizableModel,
  type HandleIndex,
  type Triple,
} from "./resizable.model.ts";

interface ResizableObservation {
  readonly layout: Triple;
  readonly sumIs100: boolean;
  readonly handle0Bounds: readonly [number, number];
  readonly handle1Bounds: readonly [number, number];
  readonly panelAState: "expanded" | "collapsed";
  readonly panelAInert: boolean;
  readonly rootState: "idle" | "dragging";
  readonly handle0State: "idle" | "dragging";
  readonly handle1State: "idle" | "dragging";
  readonly handle0Tabbable: boolean;
  readonly handle1Tabbable: boolean;
  readonly commitsOnEvent: number;
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const PX_PER_PERCENT = (406 - 2 * 3) / 100;

function createResizableSut(controlled = false) {
  return createSut(resizableModel, {
    create: () => {
      const modelLayout = shallowRef<number[]>([30, 40, 30]);
      const groupDisabled = shallowRef(false);
      const handle0Disabled = shallowRef(false);
      const controller = createResizableController();
      let commitsOnEvent = 0;
      let pointerId = 1;
      let activePointerId = 0;
      let dragOrigin = { x: 0, y: 0 };

      const view = render(
        withProps(ResizableMbt, () => ({
          modelValue: controlled ? modelLayout.value : undefined,
          "onUpdate:modelValue": controlled
            ? (next: number[]) => {
                modelLayout.value = next;
              }
            : undefined,
          groupDisabled: groupDisabled.value,
          handle0Disabled: handle0Disabled.value,
          controller,
          onLayoutCommit: () => {
            commitsOnEvent += 1;
          },
        })),
      );

      const handleEl = (index: HandleIndex) =>
        screen.getByRole("separator", { name: index === 0 ? "Handle A" : "Handle B" });
      const panelAEl = () => view.container.querySelector<HTMLElement>("#panel-a")!;
      const rootEl = () => view.container.querySelector<HTMLElement>(".mbt-root")!;
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      const dispatchKey = (key: string, shiftKey = false) => {
        commitsOnEvent = 0;
        const active = document.activeElement;
        if (!(active instanceof HTMLElement)) return;
        active.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
      };

      return {
        events: {
          FOCUS_HANDLE: async ({ index }) => {
            commitsOnEvent = 0;
            const handle = handleEl(index);
            if (handle.getAttribute("tabindex") === "0") {
              handle.focus();
            }
            await nextTick();
          },
          ARROW_RIGHT: async () => {
            dispatchKey("ArrowRight");
          },
          ARROW_LEFT: async () => {
            dispatchKey("ArrowLeft");
          },
          SHIFT_ARROW_RIGHT: async () => {
            dispatchKey("ArrowRight", true);
          },
          HOME: async () => {
            dispatchKey("Home");
          },
          END: async () => {
            dispatchKey("End");
          },
          ENTER: async () => {
            dispatchKey("Enter");
          },
          KEY_UP: async () => {
            commitsOnEvent = 0;
            const active = document.activeElement;
            if (active instanceof HTMLElement) {
              active.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
            }
          },
          LEAVE: async () => {
            commitsOnEvent = 0;
            outsideEl().focus();
            await nextTick();
          },
          DBLCLICK_HANDLE: async ({ index }) => {
            commitsOnEvent = 0;
            handleEl(index).dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
            await nextTick();
          },
          START_DRAG: async ({ index }) => {
            commitsOnEvent = 0;
            const handle = handleEl(index);
            const rect = handle.getBoundingClientRect();
            dragOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
            activePointerId = ++pointerId;
            handle.dispatchEvent(
              new PointerEvent("pointerdown", {
                pointerId: activePointerId,
                pointerType: "mouse",
                button: 0,
                buttons: 1,
                isPrimary: true,
                clientX: dragOrigin.x,
                clientY: dragOrigin.y,
                bubbles: true,
                cancelable: true,
              }),
            );
            await nextTick();
          },
          DRAG_MOVE: async ({ deltaPercent }) => {
            commitsOnEvent = 0;
            document.dispatchEvent(
              new PointerEvent("pointermove", {
                pointerId: activePointerId,
                pointerType: "mouse",
                buttons: 1,
                isPrimary: true,
                clientX: dragOrigin.x + deltaPercent * PX_PER_PERCENT,
                clientY: dragOrigin.y,
                bubbles: true,
              }),
            );
            await frame();
            await nextTick();
          },
          POINTER_UP: async () => {
            commitsOnEvent = 0;
            document.dispatchEvent(
              new PointerEvent("pointerup", {
                pointerId: activePointerId,
                pointerType: "mouse",
                button: 0,
                buttons: 0,
                isPrimary: true,
                bubbles: true,
              }),
            );
            await nextTick();
          },
          ESCAPE_DRAG: async () => {
            commitsOnEvent = 0;
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            await nextTick();
          },
          TOGGLE_HANDLE0_DISABLED: async () => {
            commitsOnEvent = 0;
            handle0Disabled.value = !handle0Disabled.value;
            await nextTick();
            if (handle0Disabled.value && document.activeElement === handleEl(0)) {
              outsideEl().focus();
            }
          },
          TOGGLE_GROUP_DISABLED: async () => {
            commitsOnEvent = 0;
            groupDisabled.value = !groupDisabled.value;
            await nextTick();
            if (groupDisabled.value) {
              outsideEl().focus();
            }
          },
          IMPERATIVE_COLLAPSE_A: async () => {
            commitsOnEvent = 0;
            controller.collapse("panel-a");
            await nextTick();
          },
          IMPERATIVE_EXPAND_A: async () => {
            commitsOnEvent = 0;
            controller.expand("panel-a");
            await nextTick();
          },
          IMPERATIVE_SET_LAYOUT: async ({ layout }) => {
            commitsOnEvent = 0;
            controller.setLayout(layout);
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): ResizableObservation => {
          const h0 = handleEl(0);
          const h1 = handleEl(1);
          const a = Number(h0.getAttribute("aria-valuenow"));
          const b = Number(h1.getAttribute("aria-valuenow"));
          const c = Math.round(100 - a - b);
          const layout = controller.getLayout();
          const sum = layout.reduce((total, value) => total + value, 0);
          return {
            layout: [a, b, c],
            sumIs100: Math.abs(sum - 100) < 1e-4,
            handle0Bounds: [Number(h0.getAttribute("aria-valuemin")), Number(h0.getAttribute("aria-valuemax"))],
            handle1Bounds: [Number(h1.getAttribute("aria-valuemin")), Number(h1.getAttribute("aria-valuemax"))],
            panelAState: panelAEl().getAttribute("data-state") === "collapsed" ? "collapsed" : "expanded",
            panelAInert: panelAEl().hasAttribute("inert"),
            rootState: rootEl().getAttribute("data-state") === "dragging" ? "dragging" : "idle",
            handle0State: h0.getAttribute("data-state") === "dragging" ? "dragging" : "idle",
            handle1State: h1.getAttribute("data-state") === "dragging" ? "dragging" : "idle",
            handle0Tabbable: h0.getAttribute("tabindex") === "0",
            handle1Tabbable: h1.getAttribute("tabindex") === "0",
            commitsOnEvent,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): ResizableObservation => {
      const { context } = snapshot;
      const bounds = expectedBounds(context);
      const dragging = snapshot.matches("dragging");
      const collapsedA = isPanelACollapsed(context.layout);
      return {
        layout: [
          Math.round(context.layout[0]),
          Math.round(context.layout[1]),
          Math.round(context.layout[2]),
        ],
        sumIs100: true,
        handle0Bounds: [Math.round(bounds[0][0]), Math.round(bounds[0][1])],
        handle1Bounds: [Math.round(bounds[1][0]), Math.round(bounds[1][1])],
        panelAState: collapsedA ? "collapsed" : "expanded",
        panelAInert: collapsedA && context.layout[0] === 0,
        rootState: dragging ? "dragging" : "idle",
        handle0State: dragging && context.activeHandle === 0 ? "dragging" : "idle",
        handle1State: dragging && context.activeHandle === 1 ? "dragging" : "idle",
        handle0Tabbable: isHandleEnabled(context, 0),
        handle1Tabbable: isHandleEnabled(context, 1),
        commitsOnEvent: context.committedOnLastEvent ? 1 : 0,
      };
    },
  });
}

describe("JokiResizable model-based tests", () => {
  const serializeState = (snapshot: {
    readonly value: unknown;
    readonly context: {
      readonly layout: Triple;
      readonly focused: HandleIndex | null;
      readonly activeHandle: HandleIndex | null;
      readonly groupDisabled: boolean;
      readonly handle0Disabled: boolean;
      readonly committedOnLastEvent: boolean;
    };
  }) =>
    JSON.stringify({
      value: snapshot.value,
      layout: snapshot.context.layout,
      focused: snapshot.context.focused,
      activeHandle: snapshot.context.activeHandle,
      groupDisabled: snapshot.context.groupDisabled,
      handle0Disabled: snapshot.context.handle0Disabled,
      committed: snapshot.context.committedOnLastEvent,
    });

  const pathEvents = {
    FOCUS_HANDLE: [
      { case: "h0", generate: fc.constant({ index: 0 as const }) },
      { case: "h1", generate: fc.constant({ index: 1 as const }) },
    ],
    DBLCLICK_HANDLE: [{ case: "h0", generate: fc.constant({ index: 0 as const }) }],
    START_DRAG: [
      { case: "h0", generate: fc.constant({ index: 0 as const }) },
      { case: "h1", generate: fc.constant({ index: 1 as const }) },
    ],
    DRAG_MOVE: [{ case: "grow", generate: fc.constant({ deltaPercent: 10 }) }],
    IMPERATIVE_SET_LAYOUT: [
      { case: "40-30-30", generate: fc.constant({ layout: [40, 30, 30] as const }) },
    ],
  };

  test("keyboard stepping, batched keyup/blur commits, Shift+Arrow, Home/End, and Enter collapse", async () => {
    const { coverage } = await testPaths(resizableModel, {
      samples: 1,
      serializeState,
      events: pathEvents,
      cover: {
        requirements: {
          "keyboard steps batch until keyup and Enter collapses panel A": [
            ({ event }) => event.type === "FOCUS_HANDLE" && event.index === 0,
            ({ event, snapshots }) =>
              event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.committedOnLastEvent === false,
            ({ event, snapshots }) =>
              event.type === "KEY_UP" && snapshots.at(-1)!.context.committedOnLastEvent === true,
            ({ event }) => event.type === "ENTER",
          ],
          "Shift+Arrow, End, Home, ArrowLeft, and blur commit": [
            ({ event }) => event.type === "SHIFT_ARROW_RIGHT",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ARROW_LEFT",
            ({ event }) => event.type === "LEAVE",
          ],
        },
      },
      sut: createResizableSut(),
    });

    assertTestCoverage(coverage, { sutComparisons: 1 });
  });

  test("pointer drag, Escape cancel, dblclick, mid-drag disable, and imperative controller", async () => {
    const { coverage } = await testPaths(resizableModel, {
      samples: 1,
      serializeState,
      events: pathEvents,
      cover: {
        requirements: {
          "pointer drag commits on pointerup and Escape restores start layout": [
            ({ event, snapshots }) => event.type === "START_DRAG" && snapshots[0]!.matches("outside"),
            ({ event }) => event.type === "DRAG_MOVE",
            ({ event }) => event.type === "POINTER_UP",
            ({ event }) => event.type === "START_DRAG",
            ({ event }) => event.type === "DRAG_MOVE",
            ({ event, snapshots }) =>
              event.type === "ESCAPE_DRAG" && snapshots.at(-1)!.context.committedOnLastEvent === false,
          ],
          "dblclick and disabling handle 0 mid-drag end drag cleanly": [
            ({ event }) => event.type === "DBLCLICK_HANDLE",
            ({ event }) => event.type === "START_DRAG" && event.index === 0,
            ({ event }) => event.type === "TOGGLE_HANDLE0_DISABLED",
            ({ event }) => event.type === "TOGGLE_GROUP_DISABLED",
          ],
          "imperative controller collapse, expand, and setLayout": [
            ({ event }) => event.type === "IMPERATIVE_COLLAPSE_A",
            ({ event }) => event.type === "IMPERATIVE_EXPAND_A",
            ({ event }) => event.type === "IMPERATIVE_SET_LAYOUT",
          ],
        },
      },
      sut: createResizableSut(),
    });

    assertTestCoverage(coverage, { sutComparisons: 1 });
  });

  test("controlled v-model mode matches the model across drags, Escape cancels, keyboard steps, and imperative updates", async () => {
    const { coverage } = await testPaths(resizableModel, {
      samples: 1,
      serializeState,
      events: pathEvents,
      cover: {
        requirements: {
          "controlled keyboard step batches until keyup": [
            ({ event }) => event.type === "FOCUS_HANDLE" && event.index === 0,
            ({ event, snapshots }) =>
              event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.committedOnLastEvent === false,
            ({ event, snapshots }) =>
              event.type === "KEY_UP" && snapshots.at(-1)!.context.committedOnLastEvent === true,
          ],
          "controlled pointer drag commits and Escape restores without commit": [
            ({ event, snapshots }) => event.type === "START_DRAG" && snapshots[0]!.matches("outside"),
            ({ event }) => event.type === "DRAG_MOVE",
            ({ event }) => event.type === "POINTER_UP",
            ({ event }) => event.type === "START_DRAG",
            ({ event }) => event.type === "DRAG_MOVE",
            ({ event, snapshots }) =>
              event.type === "ESCAPE_DRAG" && snapshots.at(-1)!.context.committedOnLastEvent === false,
          ],
        },
      },
      sut: createResizableSut(true),
    });

    assertTestCoverage(coverage, { sutComparisons: 1 });
  });

  test("random interleavings of keyboard, drags, Escape cancels, dblclick, disabled toggles, and imperative updates match the model", async () => {
    const { coverage } = await propertyTest(resizableModel, {
      seed: 2026,
      numRuns: 16,
      maxCommands: 12,
      events: {
        FOCUS_HANDLE: { generate: fc.record({ index: fc.constantFrom<HandleIndex>(0, 1) }), offModel: "unsendable" },
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        SHIFT_ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        KEY_UP: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "unsendable" },
        DBLCLICK_HANDLE: { generate: fc.record({ index: fc.constantFrom<HandleIndex>(0, 1) }), offModel: "unsendable" },
        START_DRAG: { generate: fc.record({ index: fc.constantFrom<HandleIndex>(0, 1) }), offModel: "unsendable" },
        DRAG_MOVE: {
          generate: fc.record({ deltaPercent: fc.constantFrom(-20, -10, 10, 15) }),
          offModel: "unsendable",
        },
        POINTER_UP: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE_DRAG: { generate: fc.constant({}), offModel: "unsendable" },
        TOGGLE_HANDLE0_DISABLED: { generate: fc.constant({}), offModel: "unsendable" },
        TOGGLE_GROUP_DISABLED: { generate: fc.constant({}), offModel: "unsendable" },
        IMPERATIVE_COLLAPSE_A: { generate: fc.constant({}), offModel: "unsendable" },
        IMPERATIVE_EXPAND_A: { generate: fc.constant({}), offModel: "unsendable" },
        IMPERATIVE_SET_LAYOUT: {
          generate: fc.record({
            layout: fc.constantFrom<Triple>([30, 40, 30], [40, 30, 30], [20, 50, 30]),
          }),
          offModel: "unsendable",
        },
      },
      sut: createResizableSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
