import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import {
  defaultCodec,
  fromText,
  lineBoundary,
  normalizeValue,
  offsetOfToken,
  offsetText,
  removedTokens,
  replaceRange,
  sliceValue,
  toLabel,
  toText,
  tokenAt,
  valueLength,
  wordBoundary,
  type TokenInputValue,
} from "../../src/token-input/token-input-model.js";
import { renderStaticHtml } from "../../src/token-input/token-input-view.js";
import type { Token } from "../../src/shared/text-editor.js";

const alice: Token = { type: "mention", value: "alice", label: "@Alice", id: "a" };
const file: Token = { type: "file", value: "src/a.ts", label: "a.ts", id: "f" };

describe("token-input model values and offsets", () => {
  test("normalizing merges strings, drops empty ones and gives tokens ids", () => {
    const value = normalizeValue(["a", "", "b", { type: "x", value: "1", label: "One" }, "", "c"]);
    expect(value).toHaveLength(3);
    expect(value[0]).toBe("ab");
    expect((value[1] as Token).id).toMatch(/^t\d+$/);
    expect(value[2]).toBe("c");
    expect(normalizeValue([alice])[0]).toBe(alice);
  });

  test("a repeated id stays with the first token, and the next gets a new one", () => {
    const [first, second] = normalizeValue([alice, alice]) as Token[];
    expect(first).toBe(alice);
    expect(second?.id).not.toBe("a");
  });

  test("a generated id skips one a token supplies", () => {
    const [generated] = normalizeValue([{ ...file, id: undefined }]) as Token[];
    const next = `t${Number(generated!.id!.slice(1)) + 1}`;
    const [made, supplied] = normalizeValue([
      { ...file, id: undefined },
      { ...file, id: next },
    ]) as Token[];
    expect(supplied?.id).toBe(next);
    expect(made?.id).not.toBe(next);
  });

  test("a supplied id too large to count past leaves generated ids unique", () => {
    normalizeValue([{ ...file, id: "t99999999999999999999" }]);
    const [first] = normalizeValue([{ ...file, id: undefined }]) as Token[];
    const [second] = normalizeValue([{ ...file, id: undefined }]) as Token[];
    expect(first?.id).not.toBe(second?.id);
  });

  test("a token counts as one offset", () => {
    const value = normalizeValue(["hi ", alice, " and ", file]);
    expect(valueLength(value)).toBe(10);
    expect(offsetText(value)).toBe("hi \uFFFC and \uFFFC");
    expect(tokenAt(value, 3)).toBe(alice);
    expect(offsetOfToken(value, "f")).toBe(9);
  });

  test("slicing keeps whole tokens", () => {
    const value = normalizeValue(["hi ", alice, "!"]);
    expect(sliceValue(value, 2, 4)).toEqual([" ", alice]);
    expect(sliceValue(value, 4)).toEqual(["!"]);
  });

  test("an edit over a token removes all of it, and edits before it shift it", () => {
    const value = normalizeValue(["ab", alice, "cd"]);
    expect(replaceRange(value, { start: 1, end: 3 }, ["X"])).toEqual(["aXcd"]);
    const shifted = replaceRange(value, { start: 0, end: 0 }, ["zz"]);
    expect(offsetOfToken(shifted, "a")).toBe(4);
    expect(removedTokens(value, replaceRange(value, { start: 2, end: 3 }, []))).toEqual([alice]);
  });

  test("word deletion stops at tokens, and removes just the token when it is next", () => {
    const value = normalizeValue(["one ", alice, "two three"]);
    expect(wordBoundary(value, 14, -1)).toBe(9);
    expect(wordBoundary(value, 8, -1)).toBe(5);
    expect(wordBoundary(value, 5, -1)).toBe(4);
    expect(wordBoundary(value, 4, -1)).toBe(0);
    expect(wordBoundary(value, 4, 1)).toBe(5);
  });

  test("line deletion goes to the start or end of the line", () => {
    const value = normalizeValue(["one\ntwo"]);
    expect(lineBoundary(value, 7, -1)).toBe(4);
    expect(lineBoundary(value, 4, -1)).toBe(3);
    expect(lineBoundary(value, 0, 1)).toBe(3);
  });
});

describe("token-input codec", () => {
  test("tokens are written as links and labels as text", () => {
    const value = normalizeValue(["Summarize ", file, " for ", alice]);
    expect(toText(value)).toBe("Summarize [@a.ts](file:src/a.ts) for [@@Alice](mention:alice)");
    expect(toLabel(value)).toBe("Summarize a.ts for @Alice");
  });

  test("labels and values with brackets and parentheses round-trip", () => {
    const token: Token = {
      type: "file",
      value: "a (copy).ts",
      label: "[draft] a\\b",
      id: "x",
    };
    expect(fromText(toText([token]))).toEqual([
      {
        type: "file",
        value: "a (copy).ts",
        label: "[draft] a\\b",
        id: expect.any(String),
      },
    ]);
  });

  test("text that looks like a token stays text, even across adjacent plain string segments", () => {
    const value = normalizeValue(["see [@x](y:z) and \\[@q](r:s)"]);
    expect(fromText(toText(value))).toEqual(value);
    expect(fromText(toText(["[", "@Ada](mention:42)"]))).toEqual(["[@Ada](mention:42)"]);
    expect(fromText(toText(["\\", "", alice]))).toEqual([
      "\\",
      { type: "mention", value: "alice", label: "@Alice", id: expect.any(String) },
    ]);
  });

  test("malformed links stay plain text", () => {
    expect(fromText("[@open](type:val")).toEqual(["[@open](type:val"]);
    expect(fromText("[@a](b c:d)")).toEqual(["[@a](b c:d)"]);
    expect(fromText("[@a](:d)")).toEqual(["[@a](:d)"]);
  });

  test("empty token.type throws a RangeError in defaultCodec.format", () => {
    expect(() => defaultCodec.format({ type: "", value: "1", label: "Empty" })).toThrow(RangeError);
  });

  test("arbitrary values and arbitrary non-empty token types round-trip through the default codec", () => {
    const charArb = fc.constantFrom(
      "a",
      "b",
      ".",
      "-",
      "_",
      " ",
      "\t",
      "\n",
      "[",
      "]",
      "(",
      ")",
      "@",
      "\\",
      ":",
      "é",
      "山",
      "[@",
      "\\[@",
    );
    const textArb = fc.array(charArb, { maxLength: 8 }).map((parts) => parts.join(""));
    const typeArb = fc.oneof(
      fc.array(charArb, { minLength: 1, maxLength: 8 }).map((parts) => parts.join("")),
      fc.string({ minLength: 1, maxLength: 12 }),
    );
    const tokenArb = fc.record({
      type: typeArb,
      value: textArb,
      label: textArb,
      status: fc.constantFrom(undefined, "pending" as const),
    });
    const valueArb = fc.array(fc.oneof(textArb, tokenArb), { maxLength: 6 });

    const strip = (input: TokenInputValue) =>
      input.map((segment) =>
        typeof segment === "string"
          ? segment
          : { type: segment.type, value: segment.value, label: segment.label },
      );

    fc.assert(
      fc.property(valueArb, (segments) => {
        expect(strip(fromText(toText(segments)))).toEqual(strip(normalizeValue(segments)));
      }),
      { numRuns: 500, seed: 42 },
    );
  });

  test("a long run of backslashes round-trips cleanly without backtracking", () => {
    const slashes = "\\".repeat(200_000);
    const value = normalizeValue([`${slashes}x[@`, alice]);
    const text = toText(value);
    expect(fromText(text)[0]).toBe(value[0]);
  });

  test("a custom codec writes and reads its own format", () => {
    const slack = {
      format: (token: Token) => `<@${token.value}>`,
      parse: (text: string) =>
        normalizeValue(
          text.split(/(<@\w+>)/).map((part) => {
            const match = /^<@(\w+)>$/.exec(part);
            return match ? { type: "mention", value: match[1]!, label: `@${match[1]!}` } : part;
          }),
        ),
    };
    const value = normalizeValue(["hi ", alice]);
    expect(toText(value, slack)).toBe("hi <@alice>");
    expect(toText(fromText("hi <@bob>", slack), slack)).toBe("hi <@bob>");
    expect(defaultCodec.escape).toBeTypeOf("function");
  });

  test("static markup treats sentinel-like plain text as text", () => {
    const html = renderStaticHtml(["data-joki-sentinel"], () => "");
    expect(html).toBe("data-joki-sentinel");
  });
});
