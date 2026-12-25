/* Text-field caret rules for toolbar roving focus: text inputs keep Home, End, and arrows
   that move their caret or selection, releasing focus only at the boundary an arrow points to,
   and placing the caret at the entry edge when roving moves into the field.

   Follows the design of ui-sdk's toolbar fields and collection helpers
   (https://github.com/vercel-labs/ui, packages/core/src/components/toolbar/toolbar-fields.ts
   and packages/core/src/foundation/focus/collection.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { isRightToLeft } from "../shared/roving-focus.js";

export function placeCaret(el: HTMLElement, forward: boolean): void {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.selectionStart === null) {
    return;
  }
  const position = forward ? el.value.length : 0;
  el.setSelectionRange(position, position);
}

export function fieldKeepsKey(event: KeyboardEvent, el: Element | null): boolean {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
    return false;
  }
  const { key } = event;
  if (key === "Home" || key === "End") return true;
  if (key === "ArrowUp" || key === "ArrowDown") {
    return el instanceof HTMLTextAreaElement || el.type === "number";
  }
  if (key !== "ArrowLeft" && key !== "ArrowRight") return false;

  const start = el.selectionStart;
  const end = el.selectionEnd;
  if (start === null || end === null) return false;
  if (start !== end) return true;

  const rtl = isRightToLeft(el);
  const backward = key === (rtl ? "ArrowRight" : "ArrowLeft");
  return backward ? start > 0 : end < el.value.length;
}
