/* Document-scoped live regions for polite and assertive screen-reader announcements.

   Adapted from ui-sdk's announce helper (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/platform/announce.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export type AnnouncePriority = "polite" | "assertive";

export interface AnnounceOptions {
  readonly priority?: AnnouncePriority;
  readonly doc?: Document;
}

const ANNOUNCE_DELAY_MS = 100;

const regions = new WeakMap<Document, Partial<Record<AnnouncePriority, HTMLElement>>>();
const pendingTimers = new WeakMap<Document, Partial<Record<AnnouncePriority, ReturnType<typeof setTimeout>>>>();

function getRegion(doc: Document, priority: AnnouncePriority): HTMLElement {
  let docRegions = regions.get(doc);
  if (docRegions === undefined) {
    docRegions = {};
    regions.set(doc, docRegions);
  }
  const existing = docRegions[priority];
  if (existing !== undefined && existing.isConnected) return existing;

  const region = doc.createElement("div");
  region.setAttribute("role", priority === "assertive" ? "alert" : "status");
  region.setAttribute("aria-live", priority);
  region.setAttribute("aria-atomic", "true");
  region.setAttribute("data-joki-announcer", priority);
  region.style.cssText =
    "position:fixed;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
  doc.body.append(region);
  docRegions[priority] = region;
  return region;
}

export function announce(text: string, options: AnnounceOptions = {}): () => void {
  const trimmed = text.trim();
  if (trimmed === "") return () => {};
  const priority = options.priority ?? "polite";
  const doc = options.doc ?? (typeof document === "undefined" ? undefined : document);
  if (doc === undefined || doc.body === null) return () => {};

  const region = getRegion(doc, priority);
  region.textContent = "";

  let timers = pendingTimers.get(doc);
  if (timers === undefined) {
    timers = {};
    pendingTimers.set(doc, timers);
  }
  if (timers[priority] !== undefined) clearTimeout(timers[priority]);
  const timer = setTimeout(() => {
    if (timers[priority] !== timer) return;
    region.textContent = trimmed;
    delete timers[priority];
  }, ANNOUNCE_DELAY_MS);
  timers[priority] = timer;

  return () => {
    if (timers[priority] === timer) {
      clearTimeout(timer);
      delete timers[priority];
    }
  };
}
