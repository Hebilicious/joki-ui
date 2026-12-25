/* Pure keyboard and motion helpers for JokiNavigationMenu, following the WAI-ARIA APG disclosure
   navigation pattern (https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/).

   Adapted from ui-sdk's navigation menu keyboard helpers (https://github.com/vercel-labs/ui,
   packages/core/src/components/navigation-menu/navigation-menu-keyboard.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export type NavigationMenuOrientation = "horizontal" | "vertical";

export type NavigationMenuMotion = "from-start" | "from-end" | "to-start" | "to-end";

export type NavigationMenuStep = 1 | -1 | "first" | "last";

export function listKey(
  key: string,
  orientation: NavigationMenuOrientation,
  rtl: boolean,
): NavigationMenuStep | "enter" | undefined {
  const inlineEnd = rtl ? "ArrowLeft" : "ArrowRight";
  const inlineStart = rtl ? "ArrowRight" : "ArrowLeft";
  const [next, previous, enter] =
    orientation === "vertical"
      ? (["ArrowDown", "ArrowUp", inlineEnd] as const)
      : ([inlineEnd, inlineStart, "ArrowDown"] as const);
  if (key === next) return 1;
  if (key === previous) return -1;
  if (key === "Home") return "first";
  if (key === "End") return "last";
  if (key === enter) return "enter";
  return undefined;
}

export function panelKey(key: string, rtl: boolean): NavigationMenuStep | undefined {
  if (key === "ArrowDown" || key === (rtl ? "ArrowLeft" : "ArrowRight")) return 1;
  if (key === "ArrowUp" || key === (rtl ? "ArrowRight" : "ArrowLeft")) return -1;
  if (key === "Home") return "first";
  if (key === "End") return "last";
  return undefined;
}

export function isModified(event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function stepIndex(index: number, step: NavigationMenuStep, count: number): number {
  if (count === 0) return -1;
  if (step === "first") return 0;
  if (step === "last") return count - 1;
  return Math.max(0, Math.min(count - 1, index + step));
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
