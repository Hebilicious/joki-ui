import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { textDiff } from "../../src/shared/text-editor.js";
import { createUndoStack, type UndoStackOptions } from "../../src/shared/undo-stack.js";

describe("createUndoStack", () => {
  test("edits in the same group within groupDelay join one entry", () => {
    const stack = createUndoStack("");
    stack.record("a", { group: "insert", time: 0 });
    stack.record("ab", { group: "insert", time: 100 });
    stack.record("abc", { group: "insert", time: 200 });
    expect(stack.canUndo()).toBe(true);
    expect(stack.undo()).toBe("");
    expect(stack.canUndo()).toBe(false);
  });

  test("a pause at or past groupDelay starts a new entry", () => {
    const stack = createUndoStack("");
    stack.record("a", { group: "insert", time: 0 });
    stack.record("ab", { group: "insert", time: 500 });
    expect(stack.undo()).toBe("a");
    expect(stack.undo()).toBe("");
  });

  test("another group or an ungrouped edit starts its own entry", () => {
    const stack = createUndoStack("");
    stack.record("ab", { group: "insert", time: 0 });
    stack.record("a", { group: "delete", time: 10 });
    stack.record("a@x", { time: 20 });
    stack.record("a@xy", { group: "insert", time: 30 });
    expect(stack.undo()).toBe("a@x");
    expect(stack.undo()).toBe("a");
    expect(stack.undo()).toBe("ab");
    expect(stack.undo()).toBe("");
    expect(stack.undo()).toBeUndefined();
  });

  test("seal ends the open group so the next edit starts a new entry", () => {
    const stack = createUndoStack("");
    stack.record("a", { group: "insert", time: 0 });
    stack.seal();
    stack.record("ab", { group: "insert", time: 10 });
    expect(stack.undo()).toBe("a");
  });

  test("redo walks forward and a new edit drops the undone branch", () => {
    const stack = createUndoStack("");
    stack.record("a");
    stack.record("b");
    expect(stack.canRedo()).toBe(false);
    expect(stack.redo()).toBeUndefined();
    expect(stack.undo()).toBe("a");
    expect(stack.canRedo()).toBe(true);
    expect(stack.redo()).toBe("b");
    expect(stack.undo()).toBe("a");
    stack.record("c");
    expect(stack.canRedo()).toBe(false);
    expect(stack.redo()).toBeUndefined();
    expect(stack.undo()).toBe("a");
  });

  test("getter options apply dynamically after creation, including shrinking limit during a grouped edit", () => {
    let options: UndoStackOptions | undefined = { limit: 5, groupDelay: 50 };
    const stack = createUndoStack(0, () => options);
    stack.record(1, { group: "typing", time: 0 });
    options = { limit: 0, groupDelay: 50 };
    stack.record(2, { group: "typing", time: 10 });
    expect(stack.canUndo()).toBe(false);
    expect(stack.undo()).toBeUndefined();

    options = { limit: 1, groupDelay: 50 };
    stack.record(3, { group: "typing", time: 100 });
    stack.record(4, { group: "typing", time: 160 });
    expect(stack.undo()).toBe(3);
    expect(stack.canUndo()).toBe(false);
  });

  test("limit drops the oldest entries", () => {
    const stack = createUndoStack(0, { limit: 2 });
    for (let value = 1; value <= 5; value += 1) {
      stack.record(value);
    }
    expect(stack.undo()).toBe(4);
    expect(stack.undo()).toBe(3);
    expect(stack.undo()).toBeUndefined();
  });

  test("map rewrites every entry without adding one, and reset clears history", () => {
    const stack = createUndoStack("a");
    stack.record("b");
    stack.map((state) => state.toUpperCase());
    expect(stack.undo()).toBe("A");
    expect(stack.redo()).toBe("B");

    stack.reset("fresh");
    expect(stack.canUndo()).toBe(false);
    expect(stack.canRedo()).toBe(false);
    expect(stack.undo()).toBeUndefined();
    expect(stack.redo()).toBeUndefined();
  });

  test("arbitrary operation sequences satisfy undo/redo round-trip, branch-clear, map, reset, and limit invariants", () => {
    type Op =
      | { readonly kind: "record"; readonly value: number; readonly group: string | undefined; readonly dt: number }
      | { readonly kind: "seal" }
      | { readonly kind: "undo" }
      | { readonly kind: "redo" }
      | { readonly kind: "map"; readonly delta: number }
      | { readonly kind: "reset"; readonly value: number }
      | { readonly kind: "options"; readonly limit: number; readonly groupDelay: number };

    const opArb: fc.Arbitrary<Op> = fc.oneof(
      fc.record({
        kind: fc.constant("record" as const),
        value: fc.integer({ min: -50, max: 50 }),
        group: fc.constantFrom<string | undefined>(undefined, "insert", "delete"),
        dt: fc.integer({ min: 0, max: 800 }),
      }),
      fc.constant({ kind: "seal" as const }),
      fc.constant({ kind: "undo" as const }),
      fc.constant({ kind: "redo" as const }),
      fc.record({ kind: fc.constant("map" as const), delta: fc.integer({ min: -5, max: 5 }) }),
      fc.record({ kind: fc.constant("reset" as const), value: fc.integer({ min: -50, max: 50 }) }),
      fc.record({
        kind: fc.constant("options" as const),
        limit: fc.integer({ min: 0, max: 5 }),
        groupDelay: fc.constantFrom(0, 100, 500),
      }),
    );

    fc.assert(
      fc.property(fc.array(opArb, { minLength: 1, maxLength: 40 }), (ops) => {
        let opts: UndoStackOptions = { limit: 4, groupDelay: 200 };
        const stack = createUndoStack(0, () => opts);
        let present = 0;
        let past: number[] = [];
        let future: number[] = [];
        let now = 0;

        for (const op of ops) {
          switch (op.kind) {
            case "options": {
              opts = { limit: op.limit, groupDelay: op.groupDelay };
              break;
            }
            case "record": {
              now += op.dt;
              const prevCanUndo = stack.canUndo();
              stack.record(op.value, { group: op.group, time: now });
              expect(stack.canRedo()).toBe(false);
              expect(stack.redo()).toBeUndefined();
              future = [];
              if (op.group === undefined) {
                past = [...past, present];
              } else if (!prevCanUndo && (opts.limit ?? 100) > 0) {
                past = [...past, present];
              }
              const maxPast = Math.max(0, opts.limit ?? 100);
              if (past.length > maxPast) past = past.slice(past.length - maxPast);
              present = op.value;
              if (maxPast === 0) expect(stack.canUndo()).toBe(false);
              break;
            }
            case "seal": {
              stack.seal();
              break;
            }
            case "undo": {
              const before = present;
              const wasUndoable = stack.canUndo();
              const result = stack.undo();
              if (!wasUndoable) {
                expect(result).toBeUndefined();
              } else {
                expect(result).toBeTypeOf("number");
                future = [before, ...future];
                present = result!;
                expect(stack.canRedo()).toBe(true);
                expect(stack.redo()).toBe(before);
                expect(stack.undo()).toBe(present);
              }
              break;
            }
            case "redo": {
              const before = present;
              const wasRedoable = stack.canRedo();
              const result = stack.redo();
              if (!wasRedoable) {
                expect(result).toBeUndefined();
              } else {
                expect(result).toBe(future[0]);
                future = future.slice(1);
                present = result!;
                expect(stack.canUndo()).toBe(true);
                expect(stack.undo()).toBe(before);
                expect(stack.redo()).toBe(present);
              }
              break;
            }
            case "map": {
              const hadUndo = stack.canUndo();
              const hadRedo = stack.canRedo();
              stack.map((v) => v + op.delta);
              present += op.delta;
              past = past.map((v) => v + op.delta);
              future = future.map((v) => v + op.delta);
              expect(stack.canUndo()).toBe(hadUndo);
              expect(stack.canRedo()).toBe(hadRedo);
              break;
            }
            case "reset": {
              stack.reset(op.value);
              present = op.value;
              past = [];
              future = [];
              expect(stack.canUndo()).toBe(false);
              expect(stack.canRedo()).toBe(false);
              expect(stack.undo()).toBeUndefined();
              expect(stack.redo()).toBeUndefined();
              break;
            }
          }
        }

        let depth = 0;
        while (stack.canUndo()) {
          expect(stack.undo()).toBeTypeOf("number");
          depth += 1;
        }
        expect(depth).toBeLessThanOrEqual(5);
      }),
      { seed: 2026, numRuns: 100 },
    );
  });
});

describe("textDiff", () => {
  test("computes minimal replacement range and inserted text", () => {
    expect(textDiff("hi @al there", "hi @alice there")).toEqual({
      range: { start: 6, end: 6 },
      inserted: "ice",
    });
    expect(textDiff("hello world", "hello!")).toEqual({
      range: { start: 5, end: 11 },
      inserted: "!",
    });
    expect(textDiff("same", "same")).toEqual({
      range: { start: 4, end: 4 },
      inserted: "",
    });
  });
});
