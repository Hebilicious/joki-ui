import { describe, expect, test } from "vite-plus/test";
import { textDiff } from "../../src/shared/text-editor.js";
import { filterTriggerItems, findTriggerMatch, mapDismissed } from "../../src/trigger-menu/trigger-match.js";

describe("trigger-match rules", () => {
  test("respects word, start, line, and anywhere boundaries and multi-character triggers", () => {
    expect(findTriggerMatch("/cmd", 0, [{ char: "/", boundary: "start" }])?.match).toEqual({
      trigger: "/",
      start: 0,
      end: 4,
      query: "cmd",
    });
    expect(findTriggerMatch(" /cmd", 0, [{ char: "/", boundary: "start" }])).toBeNull();
    expect(findTriggerMatch("hello\n/cmd", 0, [{ char: "/", boundary: "line" }])?.match).toEqual({
      trigger: "/",
      start: 6,
      end: 10,
      query: "cmd",
    });
    expect(findTriggerMatch("hello /cmd", 0, [{ char: "/", boundary: "line" }])).toBeNull();
    expect(findTriggerMatch("foo@bar", 0, [{ char: "@", boundary: "anywhere" }])?.match).toEqual({
      trigger: "@",
      start: 3,
      end: 7,
      query: "bar",
    });
    expect(findTriggerMatch("see [[Spec", 0, [{ char: "[[" }])?.match).toEqual({
      trigger: "[[",
      start: 4,
      end: 10,
      query: "Spec",
    });
    expect(findTriggerMatch("hi ＠al", 0, [{ char: "@" }])?.match).toEqual({
      trigger: "@",
      start: 3,
      end: 6,
      query: "al",
    });
  });

  test("enforces spaces, numeric word caps, custom pattern, and maxLength", () => {
    expect(findTriggerMatch("@next Wed", 0, [{ char: "@", spaces: true }])?.match.query).toBe("next Wed");
    expect(findTriggerMatch("@next  Wed", 0, [{ char: "@", spaces: true }])).toBeNull();
    expect(findTriggerMatch("@one two", 0, [{ char: "@", spaces: 2 }])?.match.query).toBe("one two");
    expect(findTriggerMatch("@one two three", 0, [{ char: "@", spaces: 2 }])).toBeNull();
    expect(findTriggerMatch("#123", 0, [{ char: "#", pattern: /[0-9]/g }])?.match.query).toBe("123");
    expect(findTriggerMatch("#12a", 0, [{ char: "#", pattern: /[0-9]/g }])).toBeNull();
    expect(findTriggerMatch("@abcd", 0, [{ char: "@", maxLength: 3 }])).toBeNull();
    expect(findTriggerMatch("@abc", 0, [{ char: "@", maxLength: 3 }])?.match.query).toBe("abc");
  });

  test("shifts, grows, and clears dismissed ranges on edits, and computes text diffs", () => {
    const dismissed = { trigger: "@", start: 4, end: 7 };
    expect(mapDismissed(dismissed, { start: 0, end: 0 }, 2)).toEqual({ trigger: "@", start: 6, end: 9 });
    expect(mapDismissed(dismissed, { start: 6, end: 7 }, 3)).toEqual({ trigger: "@", start: 4, end: 9 });
    expect(mapDismissed(dismissed, { start: 4, end: 5 }, 0)).toBeNull();
    expect(textDiff("hi @al there", "hi @alice there")).toEqual({ range: { start: 6, end: 6 }, inserted: "ice" });
  });

  test("filters by label, keywords, custom predicate, or disabled filter", () => {
    const items = [
      { value: "1", label: "José", keywords: ["ops"] },
      { value: "2", label: "Alice", keywords: ["eng"] },
    ];
    expect(filterTriggerItems(items, "ops").map((i) => i.value)).toEqual(["1"]);
    expect(filterTriggerItems(items, "x", false)).toHaveLength(2);
    expect(filterTriggerItems(items, "2", (item, q) => item.value === q).map((i) => i.value)).toEqual(["2"]);
  });
});
