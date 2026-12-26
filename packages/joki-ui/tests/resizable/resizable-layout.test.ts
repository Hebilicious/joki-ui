import fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { createActor } from "xstate";

import {
  allHandleBounds,
  carryLayout,
  constraintsOf,
  endDelta,
  fitLayout,
  handleBounds,
  homeDelta,
  initialLayout,
  isAbsolute,
  isCollapsed,
  keyDelta,
  resizeAt,
  resizePanel,
  sameLayout,
  sameSize,
  settle,
  toCSS,
  toggleTarget,
  toPercent,
  type PanelConstraints,
} from "../../src/resizable/resizable-layout.ts";
import { resizableMachine, type ResizableMachineEvent } from "../../src/resizable/resizable-machine.ts";
import {
  loadLayout,
  resizableStorageKey,
  saveLayout,
  type ResizableStorage,
} from "../../src/resizable/resizable-storage.ts";

function panel(overrides: Partial<PanelConstraints> = {}): PanelConstraints {
  return {
    min: 0,
    max: 100,
    collapsible: false,
    collapsed: 0,
    initial: undefined,
    ...overrides,
  };
}

describe("resizable-layout: sizes and units", () => {
  test("resolves numbers, percentages, px, and rem against container space", () => {
    expect(toPercent(30, 0)).toBe(30);
    expect(toPercent("30%", 0)).toBe(30);
    expect(toPercent("200px", 800)).toBe(25);
    expect(toPercent("10rem", 800, 20)).toBe(25);
    expect(toPercent("10rem", 800)).toBe(20);
    expect(toPercent(undefined, 800)).toBeUndefined();
    expect(toPercent(Number.NaN, 800)).toBeUndefined();
    expect(toPercent(Number.POSITIVE_INFINITY, 800)).toBeUndefined();
  });

  test("distinguishes absolute units and leaves pixel/rem sizes undefined before measurement", () => {
    expect(isAbsolute(30)).toBe(false);
    expect(isAbsolute("30%")).toBe(false);
    expect(isAbsolute("240px")).toBe(true);
    expect(isAbsolute("16rem")).toBe(true);
    expect(isAbsolute(undefined)).toBe(false);
    expect(toPercent("200px", 0)).toBeUndefined();
    expect(toPercent("12rem", -100)).toBeUndefined();
    expect(constraintsOf({ minSize: "200px" }, 0).min).toBe(0);
  });

  test("formats CSS basis values for first paint", () => {
    expect(toCSS(30)).toBe("30%");
    expect(toCSS("30%")).toBe("30%");
    expect(toCSS("240px")).toBe("240px");
    expect(toCSS("16rem")).toBe("16rem");
  });

  test("clamps max >= min and collapsed <= min in constraintsOf", () => {
    expect(constraintsOf({ minSize: 30, maxSize: 20, collapsedSize: 40 }, 1000)).toEqual({
      min: 30,
      max: 30,
      collapsible: false,
      collapsed: 30,
      initial: undefined,
    });
    expect(constraintsOf({ defaultSize: 120, collapsible: true, minSize: "100px", collapsedSize: "40px" }, 1000)).toEqual({
      min: 10,
      max: 100,
      collapsible: true,
      collapsed: 4,
      initial: 100,
    });
  });

  test("compares sizes and layouts within floating-point epsilon", () => {
    expect(sameSize(25, 25 + 1e-7)).toBe(true);
    expect(sameSize(25, 25.001)).toBe(false);
    expect(sameLayout([25, 75], [25 + 1e-7, 75 - 1e-7])).toBe(true);
    expect(sameLayout([25, 75], [25, 74.99])).toBe(false);
    expect(sameLayout([25, 75], [25, 50, 25])).toBe(false);
  });

  test("identifies collapsed panels only when collapsible and collapsed < min", () => {
    const collapsible = panel({ min: 20, collapsible: true, collapsed: 5 });
    expect(isCollapsed(collapsible, 5)).toBe(true);
    expect(isCollapsed(collapsible, 20)).toBe(false);
    expect(isCollapsed(panel({ min: 20, collapsible: false, collapsed: 0 }), 0)).toBe(false);
    expect(isCollapsed(panel({ min: 0, collapsible: true, collapsed: 0 }), 0)).toBe(false);
  });
});

describe("resizable-layout: settling", () => {
  const sidebar = panel({ min: 20, collapsible: true });

  test("collapses an open panel past half the span on pointer drags and stops at min before", () => {
    expect(settle(sidebar, 11, 30)).toBe(20);
    expect(settle(sidebar, 9, 30)).toBe(0);
  });

  test("opens a collapsed panel to min past half the span on pointer drags", () => {
    expect(settle(sidebar, 9, 0)).toBe(0);
    expect(settle(sidebar, 11, 0)).toBe(20);
  });

  test("uses threshold 1.0 for keyboard steps: one step past min collapses and one step out opens", () => {
    expect(settle(sidebar, 19, 20, 1)).toBe(0);
    expect(settle(sidebar, 1, 0, 1)).toBe(20);
  });

  test("respects non-zero collapsedSize and non-collapsible min", () => {
    const rail = panel({ min: 20, collapsible: true, collapsed: 4 });
    expect(settle(rail, 13, 30, 0.5)).toBe(20);
    expect(settle(rail, 11, 30, 0.5)).toBe(4);
    expect(settle(rail, 19, 20, 1)).toBe(4);
    expect(settle(rail, 5, 4, 1)).toBe(20);
    expect(settle(panel({ min: 20 }), 5, 30)).toBe(20);
  });
});

describe("resizable-layout: moving handles, cascades, barriers, and bounds", () => {
  test("transfers delta equally between adjacent panels", () => {
    expect(resizeAt([30, 70], [panel(), panel()], 0, 10)).toEqual([40, 60]);
    expect(resizeAt([30, 70], [panel(), panel()], 0, -10)).toEqual([20, 80]);
  });

  test("returns the exact same layout reference when nothing can move", () => {
    const layout = [30, 70];
    expect(resizeAt(layout, [panel({ max: 30 }), panel()], 0, 10)).toBe(layout);
    expect(resizeAt(layout, [panel(), panel()], 0, 0)).toBe(layout);
    expect(resizeAt(layout, [panel(), panel()], 1, 10)).toBe(layout);
    expect(resizeAt(layout, [panel(), panel()], -1, 10)).toBe(layout);
    expect(resizeAt(layout, [panel(), panel()], 0, Number.NaN)).toBe(layout);
  });

  test("cascades excess shrink outward to subsequent panels", () => {
    const panels = [panel(), panel({ min: 20 }), panel()];
    expect(resizeAt([20, 30, 50], panels, 0, 30)).toEqual([50, 20, 30]);
  });

  test("stops outward cascade in both directions and rejects movement at disabled (locked) handles", () => {
    const panels = [panel(), panel({ min: 20 }), panel(), panel({ min: 10 })];
    const layout = [20, 30, 30, 20];
    expect(resizeAt(layout, panels, 1, 10, 0.5, [false, true])).toBe(layout);
    expect(resizeAt(layout, panels, 1, -10, 0.5, [false, true])).toBe(layout);
    expect(resizeAt(layout, panels, 0, 30, 0.5, [false, true])).toEqual([30, 20, 30, 20]);
    expect(resizeAt(layout, panels, 2, -40, 0.5, [false, true])).toEqual([20, 30, 0, 50]);
    expect(resizeAt([20, 30, 0, 50], panels, 2, -5, 0.5, [false, true])).toEqual([20, 30, 0, 50]);
    expect(resizeAt(layout, panels, 0, 30)).toEqual([50, 20, 10, 20]);
  });

  test("computes handle bounds stopping at disabled handles and pinning locked handles", () => {
    const panels = [panel(), panel({ min: 20 }), panel()];
    expect(handleBounds([20, 30, 50], panels, 0, [false, true])).toEqual({ min: 0, max: 30 });
    expect(handleBounds([20, 30, 50], panels, 1, [false, true])).toEqual({ min: 30, max: 30 });
    expect(allHandleBounds([20, 30, 50], panels, [false, true])).toEqual([
      { min: 0, max: 30 },
      { min: 30, max: 30 },
    ]);
    expect(handleBounds([20, 30, 50], panels, 0)).toEqual({ min: 0, max: 80 });
  });

  test("respects growing panel max, collapsible snap/reopen, and capacity limits", () => {
    expect(resizeAt([20, 80], [panel({ max: 40 }), panel()], 0, 50)).toEqual([40, 60]);

    const collapsible = [panel({ min: 20, collapsible: true }), panel()];
    expect(resizeAt([30, 70], collapsible, 0, -15)).toEqual([20, 80]);
    expect(resizeAt([30, 70], collapsible, 0, -21)).toEqual([0, 100]);
    expect(resizeAt([0, 100], collapsible, 0, 5)).toEqual([0, 100]);
    expect(resizeAt([0, 100], collapsible, 0, 12)).toEqual([20, 80]);

    const cappedNeighbor = [panel({ min: 20, collapsible: true }), panel({ max: 75 })];
    expect(resizeAt([30, 70], cappedNeighbor, 0, -25)).toEqual([25, 75]);

    const tightNeighbor = [panel({ min: 30, collapsible: true }), panel({ min: 80 })];
    expect(resizeAt([0, 100], tightNeighbor, 0, 40)).toEqual([0, 100]);
  });

  test("computes Home/End deltas and handle bounds including collapsible and out-of-bounds fallbacks", () => {
    const collapsible = [panel({ min: 10, max: 60, collapsible: true }), panel({ min: 30 })];
    expect(homeDelta([30, 70], collapsible, 0)).toBe(-30);
    expect(endDelta([30, 70], collapsible, 0)).toBe(30);
    expect(handleBounds([30, 70], collapsible, 0)).toEqual({ min: 0, max: 60 });
    expect(handleBounds([30, 70], [panel({ min: 10 }), panel({ min: 50 })], 0)).toEqual({ min: 10, max: 50 });

    expect(allHandleBounds([30, 70], [panel({ min: 20, collapsible: true }), panel()])).toEqual([{ min: 0, max: 100 }]);
    expect(allHandleBounds([5, 95], [panel({ min: 10 }), panel()])).toEqual([{ min: 10, max: 100 }]);
    expect(allHandleBounds([100], [panel()])).toEqual([]);
  });

  test("property: allHandleBounds O(n) fast path matches per-handle handleBounds on feasible non-collapsible layouts", () => {
    const scenarioArb = fc
      .integer({ min: 2, max: 7 })
      .chain((count) =>
        fc.record({
          mins: fc.array(fc.double({ min: 0, max: Math.floor(80 / count), noNaN: true }), {
            minLength: count,
            maxLength: count,
          }),
          maxExtras: fc.array(fc.double({ min: 100 / count, max: 100, noNaN: true }), {
            minLength: count,
            maxLength: count,
          }),
          rawLayout: fc.array(fc.double({ min: 1, max: 100, noNaN: true }), { minLength: count, maxLength: count }),
          locked: fc.array(fc.boolean(), { minLength: count - 1, maxLength: count - 1 }),
        }),
      );

    fc.assert(
      fc.property(scenarioArb, ({ mins, maxExtras, rawLayout, locked }) => {
        const panels = mins.map((min, index) =>
          panel({
            min,
            max: Math.min(100, Math.max(min, min + (maxExtras[index] ?? 100))),
            collapsible: false,
          }),
        );
        const layout = fitLayout(rawLayout, panels);
        const all = allHandleBounds(layout, panels, locked);
        expect(all).toHaveLength(panels.length - 1);
        for (let handle = 0; handle < panels.length - 1; handle++) {
          const single = handleBounds(layout, panels, handle, locked);
          expect(all[handle]!.min).toBeCloseTo(single.min, 8);
          expect(all[handle]!.max).toBeCloseTo(single.max, 8);
        }
      }),
      { numRuns: 200, seed: 42 },
    );
  });

  test("property: resizeAt conserves total layout sum, pins locked handles, and never mutates panels past a locked handle", () => {
    const moveArb = fc
      .integer({ min: 3, max: 6 })
      .chain((count) =>
        fc.record({
          mins: fc.array(fc.double({ min: 0, max: 10, noNaN: true }), { minLength: count, maxLength: count }),
          rawLayout: fc.array(fc.double({ min: 1, max: 50, noNaN: true }), { minLength: count, maxLength: count }),
          handle: fc.integer({ min: 0, max: count - 2 }),
          delta: fc.double({ min: -100, max: 100, noNaN: true }),
          lockedIndex: fc.integer({ min: 0, max: count - 2 }),
        }),
      );

    fc.assert(
      fc.property(moveArb, ({ mins, rawLayout, handle, delta, lockedIndex }) => {
        const panels = mins.map((min) => panel({ min, max: 100 }));
        const layout = fitLayout(rawLayout, panels);
        const locked = Array.from({ length: panels.length - 1 }, (_, index) => index === lockedIndex);
        const next = resizeAt(layout, panels, handle, delta, 0.5, locked);

        const sumBefore = layout.reduce((a, b) => a + b, 0);
        const sumAfter = next.reduce((a, b) => a + b, 0);
        expect(sumAfter).toBeCloseTo(sumBefore, 6);

        if (handle === lockedIndex) {
          expect(next).toBe(layout);
          return;
        }
        if (delta > 0 && lockedIndex > handle) {
          for (let index = lockedIndex + 1; index < panels.length; index++) {
            expect(next[index]).toBeCloseTo(layout[index]!, 9);
          }
        }
        if (delta < 0 && lockedIndex < handle) {
          for (let index = 0; index <= lockedIndex; index++) {
            expect(next[index]).toBeCloseTo(layout[index]!, 9);
          }
        }
      }),
      { numRuns: 150, seed: 105 },
    );
  });
});

describe("resizable-layout: fitting, initial, dynamic carry, resizePanel, toggleTarget, and keyDelta", () => {
  test("fits layouts to sum 100, clamps to bounds, keeps collapsed panels collapsed, and reopens collapsed panels when needed to satisfy feasible max bounds", () => {
    expect(fitLayout([1, 3], [panel(), panel()])).toEqual([25, 75]);
    expect(fitLayout([10, 90], [panel({ min: 20 }), panel()])).toEqual([20, 80]);
    expect(fitLayout([50, 50], [panel({ max: 30 }), panel()])).toEqual([30, 70]);
    expect(fitLayout([0, 50, 50], [panel({ min: 20, collapsible: true }), panel(), panel()])).toEqual([0, 50, 50]);
    expect(fitLayout([0, 100], [panel({ min: 20, collapsible: true }), panel({ max: 80 })])).toEqual([20, 80]);
    expect(fitLayout([0, 100], [panel({ min: 20, collapsible: true }), panel({ max: 90 })])).toEqual([20, 80]);
    expect(
      fitLayout(
        [0, 0],
        [panel({ min: 20, max: 85, collapsible: true }), panel({ min: 20, max: 100, collapsible: true })],
      ),
    ).toEqual([80, 20]);
    expect(
      fitLayout(
        [0, 100],
        [panel({ min: 20, collapsed: 19.9999995, collapsible: true }), panel({ max: 60 })],
      ),
    ).toEqual([40, 60]);
    expect(fitLayout([50, 50], [panel({ max: 30 }), panel({ max: 30 })])).toEqual([30, 70]);
  });

  test("shares remaining space evenly in initialLayout", () => {
    expect(initialLayout([panel({ initial: 40 }), panel(), panel()])).toEqual([40, 30, 30]);
    expect(initialLayout([panel(), panel(), panel()]).map((size) => Math.round(size * 1000) / 1000)).toEqual([
      33.333, 33.333, 33.333,
    ]);
  });

  test("preserves relative ratios across added and removed panels in carryLayout", () => {
    const previous = { ids: ["a", "b"], layout: [25, 75] };
    expect(carryLayout(previous, ["a", "b", "c"], [panel(), panel(), panel({ initial: 20 })])).toEqual([20, 60, 20]);
    expect(carryLayout({ ids: ["a", "b", "c"], layout: [20, 60, 20] }, ["a", "b"], [panel(), panel()])).toEqual([25, 75]);
    expect(carryLayout(previous, ["x", "y"], [panel({ initial: 40 }), panel()])).toEqual([40, 60]);
  });

  test("resizes a panel through the best unlocked adjacent handle", () => {
    const panels = [panel(), panel(), panel()];
    expect(resizePanel([30, 40, 30], panels, 0, 20)).toEqual([20, 50, 30]);
    expect(resizePanel([30, 40, 30], panels, 2, 40)).toEqual([30, 30, 40]);
    expect(resizePanel([30, 40, 30], panels, 1, 50, 0.5, [false, true])).toEqual([20, 50, 30]);
    expect(resizePanel([30, 40, 30], panels, 1, 50, 0.5, [true, true])).toEqual([30, 40, 30]);
  });

  test("picks the primary collapsible panel before the handle, or the one after", () => {
    expect(toggleTarget([panel({ collapsible: true }), panel()], 0)).toBe(0);
    expect(toggleTarget([panel(), panel({ collapsible: true })], 0)).toBe(1);
    expect(toggleTarget([panel(), panel()], 0)).toBeNull();
  });

  test("maps arrow keys along horizontal LTR, horizontal RTL, and vertical axes with Shift largeStep", () => {
    const base = { vertical: false, rtl: false, step: 1, largeStep: 10, shiftKey: false };
    expect(keyDelta("ArrowRight", base)).toBe(1);
    expect(keyDelta("ArrowLeft", base)).toBe(-1);
    expect(keyDelta("ArrowRight", { ...base, shiftKey: true })).toBe(10);
    expect(keyDelta("ArrowRight", { ...base, rtl: true })).toBe(-1);
    expect(keyDelta("ArrowLeft", { ...base, rtl: true })).toBe(1);
    expect(keyDelta("ArrowDown", base)).toBeNull();
    expect(keyDelta("ArrowUp", base)).toBeNull();
    expect(keyDelta("ArrowDown", { ...base, vertical: true })).toBe(1);
    expect(keyDelta("ArrowUp", { ...base, vertical: true, shiftKey: true })).toBe(-10);
    expect(keyDelta("ArrowRight", { ...base, vertical: true })).toBeNull();
  });
});

describe("resizable-storage", () => {
  function memoryStorage(): { storage: ResizableStorage; items: Map<string, string> } {
    const items = new Map<string, string>();
    return {
      items,
      storage: {
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => void items.set(key, value),
      },
    };
  }

  test("uses joki-resizable:<autoSaveId> and isolates saved layouts by panel id tuple", () => {
    const { storage, items } = memoryStorage();
    expect(resizableStorageKey("editor")).toBe("joki-resizable:editor");
    saveLayout("editor", ["a", "b"], [25.1234, 74.8766], storage);
    saveLayout("editor", ["a", "b", "c"], [20, 60, 20], storage);
    expect(items.has("joki-resizable:editor")).toBe(true);
    expect(loadLayout("editor", ["a", "b"], storage)).toEqual([25.123, 74.877]);
    expect(loadLayout("editor", ["a", "b", "c"], storage)).toEqual([20, 60, 20]);
    expect(loadLayout("editor", ["a", "c"], storage)).toBeUndefined();
  });

  test("safely ignores corrupt, malformed, prototype-key, unavailable, or throwing storage", () => {
    const { storage } = memoryStorage();
    storage.setItem(resizableStorageKey("broken"), "{");
    expect(loadLayout("broken", ["a"], storage)).toBeUndefined();

    storage.setItem(resizableStorageKey("array-root"), "[10, 90]");
    expect(loadLayout("array-root", ["a", "b"], storage)).toBeUndefined();

    storage.setItem(resizableStorageKey("bad-values"), JSON.stringify({ "a,b": [30, null] }));
    expect(loadLayout("bad-values", ["a", "b"], storage)).toBeUndefined();

    storage.setItem(resizableStorageKey("proto"), JSON.stringify({ "a,b": [40, 60] }));
    expect(loadLayout("proto", ["toString"], storage)).toBeUndefined();
    expect(loadLayout("proto", ["constructor"], storage)).toBeUndefined();

    let readFailureWrites = 0;
    const flakyRead: ResizableStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        readFailureWrites++;
      },
    };
    expect(loadLayout("editor", ["a"], flakyRead)).toBeUndefined();
    expect(() => saveLayout("editor", ["a", "b"], [30, 70], flakyRead)).not.toThrow();
    expect(readFailureWrites).toBe(0);

    let writeAttempts = 0;
    const fullStorage: ResizableStorage = {
      getItem: () => null,
      setItem: () => {
        writeAttempts++;
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => saveLayout("editor", ["a"], [100], fullStorage)).not.toThrow();
    expect(writeAttempts).toBe(1);
  });
});

describe("resizable-machine", () => {
  test("handles drag start, moves, end, and cancel while cloning startLayout", () => {
    const actor = createActor(resizableMachine).start();
    const start = [30, 70];
    const downEvent = new Event("pointerdown");
    const moveEvent = new Event("pointermove");

    actor.send({ type: "HOVER_ENTER", handleKey: "h0" });
    actor.send({ type: "START_DRAG", handleKey: "h0", handleIndex: 0, startLayout: start, event: downEvent });
    start[0] = 99;

    expect(actor.getSnapshot().value).toBe("dragging");
    expect(actor.getSnapshot().context).toEqual({
      activeHandleKey: "h0",
      activeHandleIndex: 0,
      hoveringHandleKey: "h0",
      startLayout: [30, 70],
      lastEvent: downEvent,
    });

    actor.send({ type: "DRAG_MOVE", event: moveEvent });
    expect(actor.getSnapshot().context.lastEvent).toBe(moveEvent);

    actor.send({ type: "START_DRAG", handleKey: "h1", handleIndex: 1, startLayout: [50, 50] });
    actor.send({ type: "KEY_STEP", handleKey: "h0", handleIndex: 0, startLayout: [40, 60] });
    expect(actor.getSnapshot().value).toBe("dragging");
    expect(actor.getSnapshot().context.activeHandleKey).toBe("h0");

    actor.send({ type: "DRAG_END" });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context).toEqual({
      activeHandleKey: null,
      activeHandleIndex: null,
      hoveringHandleKey: "h0",
      startLayout: null,
      lastEvent: undefined,
    });

    actor.send({ type: "START_DRAG", handleKey: "h0", handleIndex: 0, startLayout: [40, 60] });
    actor.send({ type: "DRAG_CANCEL" });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.startLayout).toBeNull();
    expect(actor.getSnapshot().context.hoveringHandleKey).toBe("h0");

    actor.stop();
  });

  test("handles keyboard stepping, handle switching, drag preemption, hover across modes, DISABLE, and HANDLE_UNMOUNT", () => {
    const actor = createActor(resizableMachine).start();
    const k1 = new Event("keydown");
    const k2 = new Event("keydown");

    actor.send({ type: "KEY_STEP", handleKey: "h0", handleIndex: 0, startLayout: [30, 70], event: k1 });
    expect(actor.getSnapshot().value).toBe("stepping");
    actor.send({ type: "HOVER_ENTER", handleKey: "h1" });
    expect(actor.getSnapshot().context.hoveringHandleKey).toBe("h1");
    actor.send({ type: "HOVER_LEAVE", handleKey: "h0" });
    expect(actor.getSnapshot().context.hoveringHandleKey).toBe("h1");

    actor.send({ type: "KEY_STEP", handleKey: "h0", handleIndex: 1, startLayout: [35, 65], event: k2 });
    expect(actor.getSnapshot().context).toEqual({
      activeHandleKey: "h0",
      activeHandleIndex: 1,
      hoveringHandleKey: "h1",
      startLayout: [30, 70],
      lastEvent: k2,
    });

    actor.send({ type: "KEY_STEP", handleKey: "h1", handleIndex: 1, startLayout: [40, 60] });
    expect(actor.getSnapshot().context.activeHandleKey).toBe("h1");
    expect(actor.getSnapshot().context.startLayout).toEqual([40, 60]);

    actor.send({ type: "DISABLE" });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.hoveringHandleKey).toBeNull();
    expect(actor.getSnapshot().context.activeHandleKey).toBeNull();

    actor.send({ type: "KEY_STEP", handleKey: "h0", handleIndex: 0, startLayout: [25, 75] });
    actor.send({ type: "START_DRAG", handleKey: "h1", handleIndex: 1, startLayout: [25, 75] });
    expect(actor.getSnapshot().value).toBe("dragging");
    expect(actor.getSnapshot().context.activeHandleKey).toBe("h1");

    actor.send({ type: "HOVER_ENTER", handleKey: "h0" });
    actor.send({ type: "HANDLE_UNMOUNT", handleKey: "h0" });
    expect(actor.getSnapshot().value).toBe("dragging");
    expect(actor.getSnapshot().context.hoveringHandleKey).toBeNull();

    actor.send({ type: "HANDLE_UNMOUNT", handleKey: "h1" });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.activeHandleKey).toBeNull();

    actor.send({ type: "KEY_STEP", handleKey: "h0", handleIndex: 0, startLayout: [50, 50] });
    actor.send({ type: "END_KEYS" });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.startLayout).toBeNull();

    actor.stop();
  });

  test("property: state/context invariants hold across arbitrary event sequences", () => {
    const handleArb = fc.constantFrom("h0", "h1");
    const layoutArb = fc.constantFrom([30, 70] as const, [45, 55] as const);
    const eventArb: fc.Arbitrary<ResizableMachineEvent> = fc.oneof(
      handleArb.map((handleKey) => ({ type: "HOVER_ENTER" as const, handleKey })),
      fc.option(handleArb, { nil: undefined }).map((handleKey) => ({ type: "HOVER_LEAVE" as const, handleKey })),
      fc.tuple(handleArb, fc.integer({ min: 0, max: 1 }), layoutArb).map(([handleKey, handleIndex, startLayout]) => ({
        type: "START_DRAG" as const,
        handleKey,
        handleIndex,
        startLayout,
        event: new Event("pointerdown"),
      })),
      fc.constant({ type: "DRAG_MOVE" as const }),
      fc.constant({ type: "DRAG_END" as const }),
      fc.constant({ type: "DRAG_CANCEL" as const }),
      fc.tuple(handleArb, fc.integer({ min: 0, max: 1 }), layoutArb).map(([handleKey, handleIndex, startLayout]) => ({
        type: "KEY_STEP" as const,
        handleKey,
        handleIndex,
        startLayout,
        event: new Event("keydown"),
      })),
      fc.constant({ type: "END_KEYS" as const }),
      fc.constant({ type: "DISABLE" as const }),
      handleArb.map((handleKey) => ({ type: "HANDLE_UNMOUNT" as const, handleKey })),
    );

    fc.assert(
      fc.property(fc.array(eventArb, { minLength: 1, maxLength: 25 }), (events) => {
        const actor = createActor(resizableMachine).start();
        for (const event of events) {
          const prev = actor.getSnapshot();
          actor.send(event);
          const snap = actor.getSnapshot();
          if (snap.value === "idle") {
            expect(snap.context.activeHandleKey).toBeNull();
            expect(snap.context.activeHandleIndex).toBeNull();
            expect(snap.context.startLayout).toBeNull();
            expect(snap.context.lastEvent).toBeUndefined();
          } else {
            expect(snap.context.activeHandleKey).not.toBeNull();
            expect(snap.context.activeHandleIndex).not.toBeNull();
            expect(snap.context.startLayout).not.toBeNull();
          }
          if (event.type === "HOVER_ENTER") {
            expect(snap.context.hoveringHandleKey).toBe(event.handleKey);
          }
          if (event.type === "HOVER_LEAVE") {
            const expectedHover =
              event.handleKey === undefined || prev.context.hoveringHandleKey === event.handleKey
                ? null
                : prev.context.hoveringHandleKey;
            expect(snap.context.hoveringHandleKey).toBe(expectedHover);
          }
          if (event.type === "DISABLE") {
            expect(snap.value).toBe("idle");
            expect(snap.context.hoveringHandleKey).toBeNull();
          }
          if (event.type === "HANDLE_UNMOUNT" && prev.context.activeHandleKey === event.handleKey) {
            expect(snap.value).toBe("idle");
          }
        }
        actor.stop();
      }),
      { numRuns: 100, seed: 105 },
    );
  });
});
