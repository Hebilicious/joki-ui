/* Pure value model, offset arithmetic, word/line boundaries, and codec for JokiTokenInput.

   Adapted from ui-sdk's token-input-model module (https://github.com/vercel-labs/ui,
   packages/core/src/components/token-input/token-input-model.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import type { TextRange, Token } from "../shared/text-editor.js";

/** A token input's value: text and tokens in order. Adjacent strings merge and empty ones drop. */
export type TokenInputValue = (string | Token)[];

/** How tokens serialize to text and parse back for the clipboard, forms, and drafts. */
export interface TokenCodec {
  readonly format: (token: Token) => string;
  readonly parse: (text: string) => TokenInputValue;
  /** Escapes plain text so `parse` reads it back as text. `next` is the following token, if any. */
  readonly escape?: ((text: string, next: Token | undefined) => string) | undefined;
}

export const TOKEN_CHAR = "\uFFFC";

let lastId = 0;

function nextId(): string {
  lastId += 1;
  return `t${lastId}`;
}

function reserveId(id: string): void {
  if (/^t\d{1,15}$/.test(id)) {
    lastId = Math.max(lastId, Number(id.slice(1)));
  }
}

export function isToken(segment: string | Token | undefined): segment is Token {
  return typeof segment === "object" && segment !== null;
}

export function normalizeValue(value: readonly (string | Token)[]): TokenInputValue {
  for (const segment of value) {
    if (isToken(segment) && segment.id) {
      reserveId(segment.id);
    }
  }
  const ids = new Set<string>();
  const result: TokenInputValue = [];
  for (const segment of value) {
    if (isToken(segment)) {
      const id = segment.id && !ids.has(segment.id) ? segment.id : nextId();
      const token = segment.id === id ? segment : { ...segment, id };
      ids.add(id);
      result.push(token);
      continue;
    }
    if (!segment) continue;
    const lastIndex = result.length - 1;
    const prev = result[lastIndex];
    if (typeof prev === "string") {
      result[lastIndex] = prev + segment;
    } else {
      result.push(segment);
    }
  }
  return result;
}

export function valueLength(value: readonly (string | Token)[]): number {
  let length = 0;
  for (const segment of value) {
    length += isToken(segment) ? 1 : segment.length;
  }
  return length;
}

export function offsetText(value: readonly (string | Token)[]): string {
  return value.map((segment) => (isToken(segment) ? TOKEN_CHAR : segment)).join("");
}

export function sliceValue(value: readonly (string | Token)[], start: number, end = Number.POSITIVE_INFINITY): TokenInputValue {
  const result: TokenInputValue = [];
  let at = 0;
  for (const segment of value) {
    const length = isToken(segment) ? 1 : segment.length;
    const from = Math.max(start - at, 0);
    const to = Math.min(end - at, length);
    if (from < to) {
      result.push(isToken(segment) ? segment : segment.slice(from, to));
    }
    at += length;
    if (at >= end) break;
  }
  return result;
}

export function replaceRange(
  value: readonly (string | Token)[],
  range: TextRange,
  content: readonly (string | Token)[],
): TokenInputValue {
  return normalizeValue([...sliceValue(value, 0, range.start), ...content, ...sliceValue(value, range.end)]);
}

export function tokenAt(value: readonly (string | Token)[], offset: number): Token | undefined {
  if (offset < 0) return undefined;
  const segment = sliceValue(value, offset, offset + 1)[0];
  return isToken(segment) ? segment : undefined;
}

export function offsetOfToken(value: readonly (string | Token)[], id: string): number {
  let at = 0;
  for (const segment of value) {
    if (isToken(segment) && segment.id === id) return at;
    at += isToken(segment) ? 1 : segment.length;
  }
  return -1;
}

export function tokensOf(value: readonly (string | Token)[]): Token[] {
  return value.filter(isToken);
}

export function removedTokens(before: readonly (string | Token)[], after: readonly (string | Token)[]): Token[] {
  const kept = new Set(tokensOf(after).map((token) => token.id));
  return tokensOf(before).filter((token) => !kept.has(token.id));
}

export function sameValue(a: readonly (string | Token)[], b: readonly (string | Token)[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((segment, index) => {
    const other = b[index];
    if (!isToken(segment) || !isToken(other)) return segment === other;
    return (
      segment.id === other.id &&
      segment.type === other.type &&
      segment.value === other.value &&
      segment.label === other.label &&
      segment.status === other.status &&
      segment.data === other.data
    );
  });
}

export function wordBoundary(value: readonly (string | Token)[], offset: number, direction: -1 | 1): number {
  const text = offsetText(value);
  let at = offset;
  const charAt = (index: number): string | undefined => text[direction < 0 ? index - 1 : index];
  const inside = (index: number): boolean => (direction < 0 ? index > 0 : index < text.length);

  if (charAt(at) === TOKEN_CHAR) return at + direction;

  while (inside(at)) {
    const ch = charAt(at);
    if (ch === undefined || !/\s/.test(ch) || ch === "\n") break;
    at += direction;
  }
  if (charAt(at) === TOKEN_CHAR && at !== offset) return at;

  while (inside(at)) {
    const ch = charAt(at);
    if (ch === undefined || /\s/.test(ch) || ch === TOKEN_CHAR) break;
    at += direction;
  }
  return at === offset && inside(at) ? at + direction : at;
}

export function lineBoundary(value: readonly (string | Token)[], offset: number, direction: -1 | 1): number {
  const text = offsetText(value);
  if (direction < 0) {
    const start = text.lastIndexOf("\n", offset - 1) + 1;
    return start === offset && offset > 0 ? offset - 1 : start;
  }
  const end = text.indexOf("\n", offset);
  if (end === -1) return text.length;
  return end === offset ? offset + 1 : end;
}

function escapeIn(text: string, special: RegExp): string {
  return text.replace(special, (char) => `\\${char}`);
}

function unescape(text: string): string {
  return text.replace(/\\([\s\S])/g, "$1");
}

const linkPattern = /\[@((?:\\[\s\S]|[^\\\]])*)\]\(((?:\\[\s\S]|[^\\:()\s])+):((?:\\[\s\S]|[^\\()])*)\)/y;

function trailingSlashes(text: string): string {
  let end = text.length;
  while (end > 0 && text[end - 1] === "\\") {
    end -= 1;
  }
  return text.slice(end);
}

/**
 * Default token codec: `[@label](type:value)`. Escapes special characters in `label`, `type`, and `value` so any
 * non-empty `type` round-trips losslessly; throws a `RangeError` if `token.type` is empty. Only `type`, `value`, and
 * `label` survive serialization (`id`, `status`, and `data` are omitted, and `parse` assigns fresh ids).
 */
export const defaultCodec: TokenCodec = {
  format(token) {
    if (token.type.length === 0) {
      throw new RangeError("defaultCodec requires a non-empty token.type");
    }
    return `[@${escapeIn(token.label, /[\\[\]]/g)}](${escapeIn(token.type, /[\\:()\s]/g)}:${escapeIn(token.value, /[\\()]/g)})`;
  },
  escape(text, next) {
    const parts = text.split("[@");
    const last = parts.pop() ?? "";
    return (
      parts.map((part) => `${part}${trailingSlashes(part)}\\[@`).join("") +
      last +
      (next ? trailingSlashes(last) : "")
    );
  },
  parse(text) {
    const value: TokenInputValue = [];
    let plain = "";
    let index = 0;
    while (index < text.length) {
      const bracket = text.indexOf("[@", index);
      if (bracket === -1) break;
      let slashes = 0;
      while (bracket - slashes - 1 >= index && text[bracket - slashes - 1] === "\\") {
        slashes += 1;
      }
      plain += text.slice(index, bracket - slashes) + "\\".repeat(Math.floor(slashes / 2));
      if (slashes % 2 === 1) {
        plain += "[@";
        index = bracket + 2;
        continue;
      }
      linkPattern.lastIndex = bracket;
      const link = linkPattern.exec(text);
      if (!link || link[1] === undefined || link[2] === undefined || link[3] === undefined) {
        plain += "[@";
        index = bracket + 2;
        continue;
      }
      value.push(plain, {
        type: unescape(link[2]),
        value: unescape(link[3]),
        label: unescape(link[1]),
      });
      plain = "";
      index = linkPattern.lastIndex;
    }
    value.push(plain + text.slice(index));
    return normalizeValue(value);
  },
};

export function toText(value: readonly (string | Token)[], codec: TokenCodec = defaultCodec): string {
  const merged: (string | Token)[] = [];
  for (const segment of value) {
    if (isToken(segment)) {
      merged.push(segment);
      continue;
    }
    if (segment.length === 0) continue;
    const lastIndex = merged.length - 1;
    const prev = merged[lastIndex];
    if (typeof prev === "string") {
      merged[lastIndex] = prev + segment;
    } else {
      merged.push(segment);
    }
  }
  return merged
    .map((segment, index) => {
      if (isToken(segment)) return codec.format(segment);
      const next = merged[index + 1];
      return codec.escape ? codec.escape(segment, isToken(next) ? next : undefined) : segment;
    })
    .join("");
}

/** Formats a value as human-readable text using each token's label. */
export function toLabel(value: readonly (string | Token)[]): string {
  return value.map((segment) => (isToken(segment) ? segment.label : segment)).join("");
}

export function fromText(text: string, codec: TokenCodec = defaultCodec): TokenInputValue {
  return codec.parse(text);
}
