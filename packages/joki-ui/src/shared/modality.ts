/* Document-level keyboard vs pointer modality tracking and tabbable selector shared by
   JokiHoverCard and JokiCarousel.

   Adapted from ui-sdk's modality helper (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/kernel/modality.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

export const TABBABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(", ");

const MODIFIER_KEYS = /^(Meta|Control|Alt|Shift)$/;

interface ModalityTracker {
  count: number;
  keyboard: boolean;
  readonly onKeydown: (event: KeyboardEvent) => void;
  readonly onPointer: () => void;
  readonly onWindowBlur: (event: Event) => void;
}

const trackers = new WeakMap<Document, ModalityTracker>();

export function acquireModality(doc: Document): () => void {
  let tracker = trackers.get(doc);
  if (tracker === undefined) {
    const view = doc.defaultView;
    const state: ModalityTracker = {
      count: 0,
      keyboard: false,
      onKeydown(event: KeyboardEvent) {
        const modifierOnly =
          event.metaKey || event.ctrlKey || event.altKey || MODIFIER_KEYS.test(event.key);
        if (event.key === "Tab" || !modifierOnly) {
          state.keyboard = true;
        }
      },
      onPointer() {
        state.keyboard = false;
      },
      onWindowBlur(event: Event) {
        if (event.target === view) {
          state.keyboard = false;
        }
      },
    };
    doc.addEventListener("keydown", state.onKeydown, true);
    doc.addEventListener("pointerdown", state.onPointer, true);
    doc.addEventListener("touchstart", state.onPointer, { capture: true, passive: true });
    view?.addEventListener("blur", state.onWindowBlur);
    trackers.set(doc, state);
    tracker = state;
  }
  tracker.count += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const current = trackers.get(doc);
    if (current === undefined) return;
    current.count -= 1;
    if (current.count > 0) return;
    doc.removeEventListener("keydown", current.onKeydown, true);
    doc.removeEventListener("pointerdown", current.onPointer, true);
    doc.removeEventListener("touchstart", current.onPointer, true);
    doc.defaultView?.removeEventListener("blur", current.onWindowBlur);
    trackers.delete(doc);
  };
}

export function isKeyboardModality(doc: Document): boolean {
  return trackers.get(doc)?.keyboard === true;
}

export function resetKeyboardModality(doc: Document): void {
  const tracker = trackers.get(doc);
  if (tracker !== undefined) tracker.keyboard = false;
}
