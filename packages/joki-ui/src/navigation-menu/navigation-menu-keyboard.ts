/* Keyboard and motion helpers for JokiNavigationMenu on the WAI-ARIA APG disclosure navigation
   pattern (https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/).

   Adapted from ui-sdk's navigation menu keyboard helpers (https://github.com/vercel-labs/ui,
   packages/core/src/components/navigation-menu/navigation-menu-keyboard.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { rovingStep, type RovingStep } from "../shared/roving-focus.js";

export type NavigationMenuOrientation = "horizontal" | "vertical";

export type NavigationMenuMotion = "from-start" | "from-end" | "to-start" | "to-end";

export function listKey(
  key: string,
  orientation: NavigationMenuOrientation,
  rtl: boolean,
): RovingStep | "enter" | undefined {
  const enter = orientation === "vertical" ? (rtl ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
  if (key === enter) return "enter";
  return rovingStep(key, orientation, rtl);
}

export function isModified(event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function motionOf(
  key: string,
  state: {
    readonly value: string | null;
    readonly previous: string | null;
    readonly forward: boolean | null;
  },
): NavigationMenuMotion | undefined {
  if (state.forward === null) return undefined;
  if (key === state.value) return state.forward ? "from-end" : "from-start";
  if (key === state.previous) return state.forward ? "to-start" : "to-end";
  return undefined;
}

export function opensElsewhere(event: Event): boolean {
  if (!(event instanceof MouseEvent)) return false;
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1;
}
