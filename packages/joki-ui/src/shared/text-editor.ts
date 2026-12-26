/* Shared text-editor adapter contract, injection key, and text diff helper.

   Adapted from ui-sdk's text-editor, caret, and Vue editor-context modules
   (https://github.com/vercel-labs/ui, packages/core/src/foundation/text/text-editor.ts,
   packages/core/src/foundation/text/caret.ts, and packages/vue/src/editor-context.ts,
   commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import type { InjectionKey } from "vue";

export interface Token {
  readonly type: string;
  readonly value: string;
  readonly label: string;
  readonly id?: string | undefined;
  readonly status?: "pending" | "unresolved" | undefined;
  readonly data?: Record<string, unknown> | undefined;
}

export type TokenInsert = Token;

export interface TextRange {
  readonly start: number;
  readonly end: number;
}

export interface TextRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type EditorChange =
  | {
      readonly type: "input";
      readonly inserted: string;
      readonly range: TextRange;
      readonly user: boolean;
    }
  | { readonly type: "selection" | "compositionstart" | "compositionend" };

export interface EditorReplaceOptions {
  readonly pending?: PromiseLike<void | Partial<TokenInsert>> | undefined;
}

export interface TextEditorAdapter {
  readonly element: HTMLElement | undefined;
  readonly textBefore: (length: number) => { readonly text: string; readonly offset: number } | null;
  readonly selection: () => TextRange | null;
  readonly rectAt: (offset: number) => TextRect | null;
  readonly replace: (range: TextRange, content: string | TokenInsert, options?: EditorReplaceOptions) => void;
  readonly subscribe: (listener: (change: EditorChange) => void) => () => void;
  readonly composing: () => boolean;
  readonly tokens?: boolean | undefined;
  readonly submit?: ((event?: Event) => void) | undefined;
}

export const TEXT_EDITOR: InjectionKey<() => TextEditorAdapter | undefined> = Symbol("joki-text-editor");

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
