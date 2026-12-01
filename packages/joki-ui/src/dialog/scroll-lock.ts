/* Stops the page from scrolling while a modal dialog is open, without moving it: the root's overflow is hidden, and a
   classic scrollbar's gutter stays reserved (`scrollbar-gutter: stable`), so the page keeps its width. The body is not
   fixed in place, so the scroll position never changes.

   The design follows ui-sdk's scroll lock (https://github.com/vercel-labs/ui, packages/core/src/foundation/popups/
   modal.ts, commit c4d98a8): one lock for every holder, released by the last one, and only the styles it set are put
   back. ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

let holders = 0;
let unfreeze: (() => void) | undefined;

/** Locks the page's scroll until every lock taken is released. The release is safe to call twice. */
export function lockScroll(): () => void {
  if (holders === 0) unfreeze = freezeRoot();
  holders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;
    unfreeze?.();
    unfreeze = undefined;
  };
}

function freezeRoot(): () => void {
  const root = document.documentElement;
  // A classic scrollbar takes room beside the content; an overlay scrollbar takes none.
  const gutter = window.innerWidth - root.clientWidth;
  const before = { overflow: root.style.overflow, scrollbarGutter: root.style.scrollbarGutter };
  root.style.overflow = "hidden";
  if (gutter > 0) root.style.scrollbarGutter = "stable";
  return () => {
    root.style.overflow = before.overflow;
    root.style.scrollbarGutter = before.scrollbarGutter;
  };
}
