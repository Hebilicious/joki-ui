// Browser drag-and-drop and clipboard helpers for JokiFileInputDropzone.
//
// Designed from Vercel's ui-sdk file-drop helper (https://github.com/vercel-labs/ui,
// packages/core/src/components/file-input/file-drop.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.
import { setRelativePath } from "./file-rules.js";

let pageDrag = false;

export function carriesFiles(event: DragEvent): boolean {
  const data = event.dataTransfer;
  if (pageDrag || data === null) return false;
  // Firefox can report `application/x-moz-file` and Chromium can omit `"Files"` from `types`.
  const types = Array.from(data.types ?? []);
  return (
    types.includes("Files") ||
    types.includes("application/x-moz-file") ||
    Array.from(data.items ?? []).some((item) => item.kind === "file")
  );
}

export function draggedTypes(dataTransfer: DataTransfer | null): string[] {
  if (!dataTransfer?.items) return [];
  return Array.from(dataTransfer.items)
    .filter((item) => item.kind === "file")
    .map((item) => item.type);
}

export function pastedFiles(event: ClipboardEvent): File[] {
  const data = event.clipboardData;
  if (data === null) return [];
  const files = Array.from(data.files ?? []);
  if (files.length > 0) return files;
  return Array.from(data.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}

const SYSTEM_FILES = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);
const FOLDER_FILE_LIMIT = 1000;

interface DroppedEntry {
  readonly isFile: boolean;
  readonly isDirectory: boolean;
  readonly fullPath: string;
  readonly file?: (resolve: (file: File) => void, reject: (error: unknown) => void) => void;
  readonly createReader?: () => {
    readonly readEntries: (resolve: (entries: DroppedEntry[]) => void, reject: (error: unknown) => void) => void;
  };
}

function asDroppedEntry(value: unknown): DroppedEntry | null {
  if (typeof value !== "object" || value === null) return null;
  if (!("isFile" in value) || !("isDirectory" in value) || !("fullPath" in value)) return null;
  if (typeof value.isFile !== "boolean" || typeof value.isDirectory !== "boolean" || typeof value.fullPath !== "string") {
    return null;
  }
  return value as DroppedEntry;
}

async function readEntries(entries: readonly DroppedEntry[], limit = FOLDER_FILE_LIMIT): Promise<File[]> {
  const files: File[] = [];
  const visit = async (entry: DroppedEntry): Promise<void> => {
    if (files.length >= limit) return;
    if (entry.isFile && entry.file !== undefined) {
      const basename = entry.fullPath.split("/").pop() ?? "";
      if (SYSTEM_FILES.has(basename)) return;
      const read = entry.file;
      const file = await new Promise<File>((resolve, reject) => read(resolve, reject));
      setRelativePath(file, entry.fullPath.replace(/^\//, ""));
      files.push(file);
      return;
    }
    const reader = entry.isDirectory ? entry.createReader?.() : undefined;
    if (reader === undefined) return;
    for (;;) {
      const batch = await new Promise<DroppedEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (batch.length === 0 || files.length >= limit) return;
      for (const child of batch) await visit(child);
    }
  };
  for (const entry of entries) {
    await visit(entry).catch(() => {});
  }
  return files;
}

export function droppedFiles(dataTransfer: DataTransfer): File[] | Promise<File[]> {
  const items = Array.from(dataTransfer.items ?? []).filter((item) => item.kind === "file");
  const entries = items.map((item) => asDroppedEntry(item.webkitGetAsEntry?.()));
  if (!entries.some((entry) => entry?.isDirectory)) {
    return Array.from(dataTransfer.files);
  }
  const loose = items
    .flatMap((item, index) => (entries[index] !== null ? [] : [item.getAsFile()]))
    .filter((file): file is File => file !== null);
  const validEntries = entries.filter((entry): entry is DroppedEntry => entry !== null);
  return readEntries(validEntries).then((files) => [...loose, ...files]);
}

const claimedEvents = new WeakSet<Event>();

export function claimEvent(event: Event): void {
  claimedEvents.add(event);
}

export function isClaimedEvent(event: Event): boolean {
  return claimedEvents.has(event);
}

export function isNativeFileInput(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && target.type === "file";
}

const dropzoneElements = new WeakSet<Element>();

export function registerDropzoneElement(el: Element): () => void {
  dropzoneElements.add(el);
  return () => {
    dropzoneElements.delete(el);
  };
}

export function closestDropzone(target: EventTarget | null): Element | null {
  for (let node = target instanceof Element ? target : null; node !== null; node = node.parentElement) {
    if (dropzoneElements.has(node)) return node;
  }
  return null;
}

let activeGuards = 0;
let releaseGlobalGuard: (() => void) | undefined;

export function guardFileDrops(): () => void {
  if (typeof window === "undefined") return () => {};
  if (activeGuards++ === 0) {
    const onDragStart = () => {
      pageDrag = true;
    };
    const onDragEnd = () => {
      pageDrag = false;
    };
    const onDragOver = (event: DragEvent) => {
      if (isClaimedEvent(event) || !carriesFiles(event) || isNativeFileInput(event.target)) return;
      event.preventDefault();
      if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "none";
    };
    const onDrop = (event: DragEvent) => {
      if (isClaimedEvent(event) || !carriesFiles(event) || isNativeFileInput(event.target)) return;
      event.preventDefault();
    };
    window.addEventListener("dragstart", onDragStart, true);
    window.addEventListener("dragend", onDragEnd, true);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    releaseGlobalGuard = () => {
      window.removeEventListener("dragstart", onDragStart, true);
      window.removeEventListener("dragend", onDragEnd, true);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      pageDrag = false;
    };
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--activeGuards === 0) {
      releaseGlobalGuard?.();
      releaseGlobalGuard = undefined;
    }
  };
}

// Tracks entered nodes instead of `relatedTarget`, which Safari omits on drag events.
export function createDragTracker(onChange: (over: boolean) => void) {
  const entered = new Set<EventTarget>();
  return {
    enter(event: DragEvent): void {
      if (event.target !== null) entered.add(event.target);
      if (entered.size === 1) onChange(true);
    },
    leave(event: DragEvent): void {
      if (event.target === null || !entered.delete(event.target)) return;
      for (const node of entered) {
        if (node instanceof Node && !node.isConnected) entered.delete(node);
      }
      if (entered.size === 0) onChange(false);
    },
    reset(): void {
      if (entered.size === 0) return;
      entered.clear();
      onChange(false);
    },
  };
}
