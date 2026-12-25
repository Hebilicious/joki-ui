/* Caret rectangle measurement and undo-preserving text replacement for native fields.

   Adapted from ui-sdk's caret module (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/text/caret.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import type { TextRange } from "./trigger-match.js";

export type TextField = HTMLInputElement | HTMLTextAreaElement;

const MIRRORED_PROPERTIES = [
  "direction",
  "boxSizing",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "fontStretch",
  "fontSize",
  "fontSizeAdjust",
  "lineHeight",
  "fontFamily",
  "fontFeatureSettings",
  "textAlign",
  "textTransform",
  "textIndent",
  "letterSpacing",
  "wordSpacing",
  "tabSize",
  "wordBreak",
  "overflowWrap",
] as const;

interface MirrorMeasurement {
  readonly x: number;
  readonly y: number;
  readonly height: number;
}

function measureInMirror(field: TextField, offset: number): MirrorMeasurement {
  const doc = field.ownerDocument;
  const style = getComputedStyle(field);
  const mirror = doc.createElement("div");
  const target = mirror.style;
  for (const name of MIRRORED_PROPERTIES) {
    target[name] = style[name];
  }
  const multiline = field.localName === "textarea";
  target.position = "absolute";
  target.visibility = "hidden";
  target.top = "0";
  target.left = "-9999px";
  target.overflow = "hidden";
  target.boxSizing = "content-box";
  target.borderStyle = "solid";
  target.whiteSpace = multiline ? "pre-wrap" : "pre";
  target.width = `${field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`;

  const marker = doc.createElement("span");
  marker.textContent = "\u200b";
  const value = field.value;
  mirror.append(value.slice(0, offset), marker, value.slice(offset));
  doc.body.append(mirror);
  const result = {
    x: marker.offsetLeft,
    y: marker.offsetTop,
    height: marker.offsetHeight,
  };
  mirror.remove();
  return result;
}

interface ValueRangeField extends HTMLInputElement {
  createValueRange?: (start: number, end: number) => { getBoundingClientRect: () => DOMRect };
}

function nativeRect(field: TextField, offset: number): DOMRect | null {
  const candidate = field as unknown as ValueRangeField;
  if (typeof candidate.createValueRange !== "function") return null;
  try {
    const rect = candidate.createValueRange(offset, offset).getBoundingClientRect();
    if (rect.height === 0 && rect.width === 0 && rect.x === 0 && rect.y === 0) return null;
    return new DOMRect(rect.x, rect.y, 0, rect.height);
  } catch {
    return null;
  }
}

export function createCaretRects(field: TextField): (offset: number) => DOMRect | null {
  let cache: {
    readonly value: string;
    readonly offset: number;
    readonly width: number;
    readonly rect: MirrorMeasurement;
  } | null = null;

  return (offset: number): DOMRect | null => {
    if (!field.isConnected) return null;
    const native = nativeRect(field, offset);
    if (native !== null) return native;
    const width = field.clientWidth;
    if (cache === null || cache.value !== field.value || cache.offset !== offset || cache.width !== width) {
      cache = {
        value: field.value,
        offset,
        width,
        rect: measureInMirror(field, offset),
      };
    }
    const box = field.getBoundingClientRect();
    return new DOMRect(
      box.left + cache.rect.x - field.scrollLeft,
      box.top + cache.rect.y - field.scrollTop,
      0,
      cache.rect.height,
    );
  };
}

export function textDiff(before: string, after: string): { readonly range: TextRange; readonly inserted: string } {
  let start = 0;
  const shortest = Math.min(before.length, after.length);
  while (start < shortest && before[start] === after[start]) {
    start += 1;
  }
  let end = 0;
  while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) {
    end += 1;
  }
  return {
    range: { start, end: before.length - end },
    inserted: after.slice(start, after.length - end),
  };
}

// Uses execCommand so browser Undo (Ctrl+Z / Cmd+Z) restores the typed trigger and query.
export function insertText(field: TextField, range: TextRange, text: string): void {
  if (field.ownerDocument.activeElement !== field) {
    field.focus({ preventScroll: true });
  }
  field.setSelectionRange(range.start, range.end);
  let inserted = false;
  try {
    inserted =
      text === "" && range.start !== range.end
        ? field.ownerDocument.execCommand("delete", false)
        : field.ownerDocument.execCommand("insertText", false, text);
  } catch {
    inserted = false;
  }
  if (inserted) return;
  field.setRangeText(text, range.start, range.end, "end");
  field.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      inputType: "insertText",
      data: text,
    }),
  );
}
