/* Shared injection scope that lets controls from other families (such as JokiToggle,
   JokiToggleGroup, and JokiMenuTrigger) participate in an enclosing roving-focus container
   like JokiToolbar without importing that family directly.

   Follows the design of ui-sdk's roving scope (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/focus/roving-scope.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import type { InjectionKey, ShallowRef } from "vue";

export type RovingScopeOrientation = "horizontal" | "vertical";

export interface RegisteredRovingItem {
  readonly key: string;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly disabled: () => boolean;
  readonly focusable: () => boolean;
  readonly keepsKey?: (event: KeyboardEvent) => boolean;
}

export interface RovingScope {
  readonly register: (item: RegisteredRovingItem) => () => void;
  readonly isTabStop: (key: string) => boolean;
  readonly remember: (key: string) => void;
  readonly keydown: (event: KeyboardEvent, from: HTMLElement | null) => boolean;
  readonly orientation: () => RovingScopeOrientation;
  readonly disabled: () => boolean;
}

export const ROVING_SCOPE: InjectionKey<RovingScope> = Symbol("joki-roving-scope");
