import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import { createTypeahead, isTypeaheadKey, TYPEAHEAD_RESET_MS } from "../../src/shared/typeahead.js";

let now = 1_000_000;

function typeahead() {
  vi.spyOn(Date, "now").mockImplementation(() => now);
  return createTypeahead();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createTypeahead", () => {
  const labels = ["Apple", "Banana", "Blueberry", "Cherry"];

  test("a single letter moves on to the next match after the start, going round", () => {
    const find = typeahead();
    expect(find.find("b", labels, 1)).toBe(2);
    now += TYPEAHEAD_RESET_MS + 1;
    expect(find.find("b", labels, 2)).toBe(1);
  });

  test("keys typed close together add up, ignoring case", () => {
    const find = typeahead();
    expect(find.find("B", labels, -1)).toBe(1);
    now += TYPEAHEAD_RESET_MS;
    expect(find.find("l", labels, 1)).toBe(2);
  });

  test("a key after the pause starts the text over", () => {
    const find = typeahead();
    find.find("b", labels, -1);
    now += TYPEAHEAD_RESET_MS + 1;
    expect(find.find("c", labels, 1)).toBe(3);
  });

  test("never matches an item without a label", () => {
    const find = typeahead();
    expect(find.find("b", ["Apple", null, "Blueberry"], 0)).toBe(2);
    now += TYPEAHEAD_RESET_MS + 1;
    expect(find.find("z", ["Apple", null], 0)).toBeUndefined();
  });
});

describe("isTypeaheadKey", () => {
  test("takes one printable key without Ctrl, Meta or Alt", () => {
    expect(isTypeaheadKey(new KeyboardEvent("keydown", { key: "a" }))).toBe(true);
    expect(isTypeaheadKey(new KeyboardEvent("keydown", { key: "a", ctrlKey: true }))).toBe(false);
    expect(isTypeaheadKey(new KeyboardEvent("keydown", { key: "ArrowDown" }))).toBe(false);
  });
});
