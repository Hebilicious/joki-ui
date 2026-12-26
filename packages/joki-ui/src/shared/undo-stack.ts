/* Framework-free grouping undo stack for editor and form state history.

   Adapted from ui-sdk's undo-stack module (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/kernel/undo-stack.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export interface UndoStackOptions {
  readonly limit?: number | undefined;
  readonly groupDelay?: number | undefined;
}

export interface UndoRecordOptions {
  readonly group?: string | undefined;
  readonly time?: number | undefined;
}

export interface UndoStack<State> {
  record(state: State, options?: UndoRecordOptions): void;
  seal(): void;
  undo(): State | undefined;
  redo(): State | undefined;
  canUndo(): boolean;
  canRedo(): boolean;
  map(update: (state: State) => State): void;
  reset(state: State): void;
}

type GroupWindow =
  | { readonly kind: "sealed" }
  | { readonly kind: "open"; readonly group: string; readonly time: number };

const SEALED: GroupWindow = { kind: "sealed" };
const DEFAULT_OPTIONS: UndoStackOptions = {};

export function createUndoStack<State>(
  initial: State,
  options: UndoStackOptions | (() => UndoStackOptions | undefined) = DEFAULT_OPTIONS,
): UndoStack<State> {
  const settings = (): UndoStackOptions => (typeof options === "function" ? options() : options) ?? DEFAULT_OPTIONS;
  let entries: State[] = [initial];
  let index = 0;
  let window: GroupWindow = SEALED;

  return {
    record(state: State, { group, time = Date.now() }: UndoRecordOptions = {}) {
      const { limit = 100, groupDelay = 500 } = settings();
      entries = entries.slice(0, index + 1);
      const joins =
        group !== undefined &&
        group !== "" &&
        window.kind === "open" &&
        window.group === group &&
        time - window.time < groupDelay;
      if (joins) {
        entries[index] = state;
      } else {
        entries.push(state);
      }
      const maxEntries = Math.max(0, limit) + 1;
      if (entries.length > maxEntries) {
        entries = entries.slice(entries.length - maxEntries);
      }
      index = entries.length - 1;
      window = group !== undefined && group !== "" ? { kind: "open", group, time } : SEALED;
    },
    seal() {
      window = SEALED;
    },
    undo() {
      window = SEALED;
      if (index === 0) return undefined;
      index -= 1;
      return entries[index];
    },
    redo() {
      window = SEALED;
      if (index === entries.length - 1) return undefined;
      index += 1;
      return entries[index];
    },
    canUndo: () => index > 0,
    canRedo: () => index < entries.length - 1,
    map(update: (state: State) => State) {
      entries = entries.map(update);
    },
    reset(state: State) {
      entries = [state];
      index = 0;
      window = SEALED;
    },
  };
}
