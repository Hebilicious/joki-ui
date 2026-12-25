/* Document-scoped polite live region for screen-reader announcements.

   Adapted from ui-sdk's announce helper (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/platform/announce.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

const ANNOUNCE_DELAY_MS = 100;

interface PoliteAnnouncer {
  region: HTMLElement | null;
  timer: ReturnType<typeof setTimeout> | undefined;
}

const announcers = new WeakMap<Document, PoliteAnnouncer>();

function getAnnouncer(doc: Document): PoliteAnnouncer {
  let state = announcers.get(doc);
  if (state === undefined) {
    state = { region: null, timer: undefined };
    announcers.set(doc, state);
  }
  if (state.region === null || !state.region.isConnected) {
    const region = doc.createElement("div");
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    region.style.cssText =
      "position:fixed;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
    doc.body.append(region);
    state.region = region;
  }
  return state;
}

export function announce(text: string, doc?: Document): () => void {
  const trimmed = text.trim();
  const targetDoc = doc ?? (typeof document === "undefined" ? undefined : document);
  if (trimmed === "" || targetDoc === undefined || targetDoc.body === null) return () => {};

  const state = getAnnouncer(targetDoc);
  const region = state.region!;
  region.textContent = "";
  if (state.timer !== undefined) clearTimeout(state.timer);

  const timer = setTimeout(() => {
    if (state.timer !== timer) return;
    region.textContent = trimmed;
    state.timer = undefined;
  }, ANNOUNCE_DELAY_MS);
  state.timer = timer;

  return () => {
    if (state.timer === timer) {
      clearTimeout(timer);
      state.timer = undefined;
    }
  };
}
