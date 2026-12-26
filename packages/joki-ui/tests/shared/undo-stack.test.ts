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

  test("getter options apply dynamically after creation", () => {
    let options: UndoStackOptions | undefined;
    const stack = createUndoStack(0, () => options);
    options = { limit: 1, groupDelay: 50 };
    stack.record(1, { group: "typing", time: 0 });
    stack.record(2, { group: "typing", time: 60 });
    expect(stack.undo()).toBe(1);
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
