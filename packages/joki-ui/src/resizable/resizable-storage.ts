// Layout persistence for JokiResizable groups with an autoSaveId.
//
// Adapted from ui-sdk's resizable storage adapter (https://github.com/vercel-labs/ui,
// packages/core/src/components/resizable/resizable-storage.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

export interface ResizableStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function resizableStorageKey(autoSaveId: string): string {
  return `joki-resizable:${autoSaveId}`;
}

function defaultStorage(): ResizableStorage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readEntries(storage: ResizableStorage, key: string): Record<string, unknown> | undefined {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return undefined;
  }
  if (raw === null) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function loadLayout(
  autoSaveId: string,
  ids: readonly string[],
  storage: ResizableStorage | undefined = defaultStorage(),
): number[] | undefined {
  if (storage === undefined) return undefined;
  const entries = readEntries(storage, resizableStorageKey(autoSaveId));
  if (entries === undefined) return undefined;
  const entryKey = ids.join(",");
  if (!Object.hasOwn(entries, entryKey)) return undefined;
  const candidate = entries[entryKey];
  if (!Array.isArray(candidate) || candidate.length !== ids.length) return undefined;
  const numbers: number[] = [];
  for (const size of candidate) {
    if (typeof size !== "number" || !Number.isFinite(size)) return undefined;
    numbers.push(size);
  }
  return numbers;
}

export function saveLayout(
  autoSaveId: string,
  ids: readonly string[],
  layout: readonly number[],
  storage: ResizableStorage | undefined = defaultStorage(),
): void {
  if (storage === undefined) return;
  const key = resizableStorageKey(autoSaveId);
  const existing = readEntries(storage, key);
  if (existing === undefined) return;
  const saved: Record<string, unknown> = Object.assign(Object.create(null) as Record<string, unknown>, existing);
  saved[ids.join(",")] = layout.map((size) => Math.round(size * 1000) / 1000);
  try {
    storage.setItem(key, JSON.stringify(saved));
  } catch {
    // Full or blocked storage keeps the layout in memory for this visit only.
  }
}
