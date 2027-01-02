/* Pure trigger matching, dismissed-match tracking, and option filtering.

   Adapted from ui-sdk's trigger-match module (https://github.com/vercel-labs/ui,
   packages/core/src/components/trigger-menu/trigger-match.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import type { TextRange } from "../shared/text-editor.js";

export type { TextRange };

export type TriggerBoundary = "start" | "line" | "word" | "anywhere";

export interface TriggerRule {
  /** The text that starts a match, such as `"@"`, `"#"`, `"/"`, or `"[["`. */
  readonly char: string;
  /** Where a match may start. Defaults to `"word"`. */
  readonly boundary?: TriggerBoundary | undefined;
  /** Whether the query may contain spaces, or up to how many words. Defaults to `false`. */
  readonly spaces?: boolean | number | undefined;
  /** Characters a query may contain, tested one at a time. Defaults to `/[\p{L}\p{N}\p{M}_\-.]/u`. */
  readonly pattern?: RegExp | undefined;
  /** The longest query before the match ends. Defaults to `50`. */
  readonly maxLength?: number | undefined;
}

export interface TriggerMatch {
  readonly trigger: string;
  readonly start: number;
  readonly end: number;
  readonly query: string;
}

export interface DismissedMatch extends TextRange {
  readonly trigger: string;
}

export interface TriggerMatchResult {
  readonly rule: number;
  readonly match: TriggerMatch;
}

export type TriggerFilter<Item> = "contains" | ((item: Item, query: string) => boolean) | false;

const DEFAULT_PATTERN = /[\p{L}\p{N}\p{M}_\-.]/u;
const DEFAULT_MAX_LENGTH = 50;

const FULL_WIDTH: Readonly<Record<string, string>> = {
  "＠": "@",
  "＃": "#",
  "／": "/",
  "＋": "+",
  "：": ":",
  "［": "[",
};
const FULL_WIDTH_PATTERN = /[＠＃／＋：［]/g;

const WORD_OPENERS = new Set(["(", "[", "{", '"', "'", "\uFFFC"]);
const STATELESS_PATTERNS = new WeakMap<RegExp, RegExp>();

export function normalizeTriggerText(text: string): string {
  return text.replace(FULL_WIDTH_PATTERN, (char) => FULL_WIDTH[char] ?? char);
}

function characterPattern(pattern: RegExp): RegExp {
  if (!pattern.global && !pattern.sticky) return pattern;
  let copy = STATELESS_PATTERNS.get(pattern);
  if (copy === undefined) {
    copy = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ""));
    STATELESS_PATTERNS.set(pattern, copy);
  }
  return copy;
}

export function isValidQuery(query: string, rule: TriggerRule): boolean {
  if (query.length > (rule.maxLength ?? DEFAULT_MAX_LENGTH)) return false;
  if (/^\s/.test(query) || query.includes("\n")) return false;

  const pattern = characterPattern(rule.pattern ?? DEFAULT_PATTERN);
  const spaces = rule.spaces ?? false;
  let words = 1;
  let previous = "";
  for (const char of query) {
    if (char === " ") {
      if (!spaces || previous === " ") return false;
      words += 1;
    } else if (!pattern.test(char)) {
      return false;
    }
    previous = char;
  }
  return typeof spaces !== "number" || words - (previous === " " ? 1 : 0) <= spaces;
}

export function isAtBoundary(text: string, index: number, offset: number, boundary: TriggerBoundary): boolean {
  const absolute = offset + index;
  if (boundary === "anywhere" || absolute === 0) return true;
  if (boundary === "start") return false;
  if (index === 0) return false;
  const before = text[index - 1] ?? "";
  if (boundary === "line") return before === "\n";
  return /\s/.test(before) || WORD_OPENERS.has(before);
}

export function lookBehind(rules: readonly TriggerRule[]): number {
  let longest = 0;
  for (const rule of rules) {
    longest = Math.max(longest, (rule.maxLength ?? DEFAULT_MAX_LENGTH) + rule.char.length);
  }
  return longest + 1;
}

export function findTriggerMatch(
  text: string,
  offset: number,
  rules: readonly TriggerRule[],
): TriggerMatchResult | null {
  if (rules.length === 0) return null;
  const source = normalizeTriggerText(text);
  const caret = source.length;
  const limit = lookBehind(rules);

  for (let index = caret - 1; index >= 0 && caret - index <= limit; index -= 1) {
    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex += 1) {
      const rule = rules[ruleIndex]!;
      const boundary = rule.boundary ?? "word";
      if (rule.char === "" || !source.startsWith(rule.char, index)) continue;
      const query = text.slice(index + rule.char.length);
      if (isValidQuery(normalizeTriggerText(query), rule) && isAtBoundary(source, index, offset, boundary)) {
        return {
          rule: ruleIndex,
          match: {
            trigger: rule.char,
            start: offset + index,
            end: offset + caret,
            query,
          },
        };
      }
    }
    const char = source[index] ?? "";
    const continues = rules.some(
      (rule) =>
        rule.char.includes(char) ||
        (char === " " && Boolean(rule.spaces)) ||
        characterPattern(rule.pattern ?? DEFAULT_PATTERN).test(char),
    );
    if (!continues) break;
  }
  return null;
}

export function mapDismissed(
  dismissed: DismissedMatch,
  range: TextRange,
  inserted: number,
): DismissedMatch | null {
  const delta = inserted - (range.end - range.start);
  const triggerEnd = dismissed.start + dismissed.trigger.length;
  if (range.end <= dismissed.start) {
    return {
      ...dismissed,
      start: dismissed.start + delta,
      end: dismissed.end + delta,
    };
  }
  if (range.start < triggerEnd) return null;
  if (range.start <= dismissed.end) {
    return {
      ...dismissed,
      end: Math.max(triggerEnd, dismissed.end + delta),
    };
  }
  return dismissed;
}

function foldForFilter(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function filterTriggerItems<
  Item extends { readonly label: string; readonly keywords?: readonly string[] | undefined },
>(
  items: readonly Item[],
  query: string,
  filter: TriggerFilter<Item> = "contains",
): readonly Item[] {
  if (filter === false || query === "") return items;
  if (typeof filter === "function") return items.filter((item) => filter(item, query));
  const needle = foldForFilter(query);
  return items.filter(
    (item) =>
      foldForFilter(item.label).includes(needle) ||
      (item.keywords?.some((keyword) => foldForFilter(keyword).includes(needle)) ?? false),
  );
}
