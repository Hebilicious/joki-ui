/* Selects the tabs of a server-rendered JokiTabs from a page's inline script, before the app has loaded, the way
   vaporpress selects its tabs (Hebilicious/acidcat, vaporpress/src/behaviors/tabs.ts). It writes each tab and panel
   as JokiTabs renders them, so hydration adopts the tab chosen here (see `selectedInPage` in tabs/use-joki-tabs.ts).

   The arrow keys are JokiTabs' own (shared/roving-focus.ts), which follow the design of ui-sdk's roving focus
   (https://github.com/vercel-labs/ui, packages/core/src/foundation/focus, commit c4d98a8). ui-sdk is Copyright 2026
   Vercel, Inc., licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */
import { isRightToLeft, moveIndex, rovingStep } from "../shared/roving-focus.js";
import { installOncePerDocument } from "./once-per-document.js";

export interface TabsInput {
  /** The selector of the tab lists to answer for. Defaults to `[role="tablist"][data-joki-tabs]`. */
  readonly list?: string | undefined;
  /** Whether the arrows wrap from the last tab to the first; match the tabs' `loop`. Defaults to `true`. */
  readonly loop?: boolean | undefined;
  /** Match the tabs' `activation`: `manual` moves focus with the arrows and selects on Enter, Space or a click. */
  readonly activation?: "automatic" | "manual" | undefined;
  /** Runs each time this script selects a tab, such as to remember the choice. */
  readonly onSelect?: ((list: HTMLElement, value: string) => void) | undefined;
}

const isTab = (element: Element): element is HTMLElement =>
  element instanceof HTMLElement &&
  element.getAttribute("role") === "tab" &&
  element.hasAttribute("data-value");
const isEnabled = (tab: HTMLElement) => tab.getAttribute("aria-disabled") !== "true";

/** The tabs of a list, in page order, without the tabs of a list nested inside it. */
function tabsOf(list: HTMLElement): HTMLElement[] {
  return [...list.querySelectorAll('[role="tab"]')].filter(
    (tab): tab is HTMLElement => isTab(tab) && tab.closest('[role="tablist"]') === list,
  );
}

const panelOf = (tab: HTMLElement) => document.getElementById(tab.getAttribute("aria-controls") ?? "");
const rememberedHidden = new WeakMap<HTMLElement, string>();

function hiddenValueFor(panel: HTMLElement): string {
  const declared = panel.getAttribute("data-joki-hidden");
  if (declared !== null) return declared;
  return rememberedHidden.get(panel) ?? "";
}

/**
 * Selects the enabled tab whose `data-value` is `value` in a JokiTabs list, as the tabs would: the tab takes
 * `aria-selected`, the tab stop and `data-state="active"`, and its panel shows, while each inactive panel hides
 * according to its own `hiddenUntilFound` policy (`hidden`, or `hidden="until-found"`). Call it from an inline script
 * to restore a remembered choice before the page paints. Returns whether such a tab exists.
 */
export function selectTab(list: HTMLElement, value: string): boolean {
  const tabs = tabsOf(list);
  const chosen = tabs.find((tab) => tab.dataset.value === value && isEnabled(tab));
  if (chosen === undefined) return false;
  for (const tab of tabs) {
    const selected = tab === chosen;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    tab.dataset.state = selected ? "active" : "inactive";
    const panel = panelOf(tab);
    if (panel === null) continue;
    panel.dataset.state = selected ? "active" : "inactive";
    if (selected) {
      const currentHidden = panel.getAttribute("hidden");
      if (currentHidden !== null && !panel.hasAttribute("data-joki-hidden")) {
        rememberedHidden.set(panel, currentHidden);
      }
      panel.removeAttribute("hidden");
    } else if (!panel.hasAttribute("hidden")) {
      panel.setAttribute("hidden", hiddenValueFor(panel));
    }
  }
  return true;
}

/**
 * Answers clicks and keys on JokiTabs lists before hydration, with one click and one keydown listener on the
 * document: a click selects a tab, and the arrows, Home and End move focus between the enabled tabs and, with
 * `automatic` activation, select the one they focus. It installs once per `list` selector in a document, marked in
 * `data-joki-tabs-input` on <html>, and returns a cleanup function that removes its listeners. An event that the tabs
 * have already handled with `preventDefault()` is left alone, so once the app has hydrated the two agree when `loop`
 * and `activation` match the tabs' props.
 */
export function selectTabsOnInput({
  list = '[role="tablist"][data-joki-tabs]',
  loop = true,
  activation = "automatic",
  onSelect,
}: TabsInput = {}): () => void {
  function found(event: Event): { tab: HTMLElement; list: HTMLElement } | undefined {
    if (event.defaultPrevented || !(event.target instanceof Element)) return undefined;
    const tab = event.target.closest('[role="tab"]');
    const owner = tab?.closest<HTMLElement>('[role="tablist"]');
    if (
      tab === null ||
      tab === undefined ||
      !isTab(tab) ||
      owner === null ||
      owner === undefined ||
      (owner as HTMLElement & { __jokiTabsHydrated?: boolean }).__jokiTabsHydrated === true
    ) {
      return undefined;
    }
    return owner.matches(list) ? { tab, list: owner } : undefined;
  }

  function select(owner: HTMLElement, tab: HTMLElement): void {
    const value = tab.dataset.value;
    if (value === undefined || tab.getAttribute("aria-selected") === "true") return;
    if (selectTab(owner, value)) onSelect?.(owner, value);
  }

  return installOncePerDocument("data-joki-tabs-input", list, () => {
    const onClick = (event: MouseEvent) => {
      const target = found(event);
      if (target === undefined) return;
      // A tab rendered as a link points at its panel; selecting shows the panel without following the link.
      if (target.tab.getAttribute("href") === `#${target.tab.getAttribute("aria-controls")}`) event.preventDefault();
      select(target.list, target.tab);
    };

    const onKeydown = (event: KeyboardEvent) => {
      const target = found(event);
      if (target === undefined || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // Native buttons click on Enter and Space, and links with href on Enter; other elements need synthetic clicks.
      const needsSyntheticClick =
        (event.key === " " && target.tab.tagName !== "BUTTON") ||
        (event.key === "Enter" &&
          target.tab.tagName !== "BUTTON" &&
          !(target.tab.tagName === "A" && target.tab.hasAttribute("href")));
      if (needsSyntheticClick) {
        event.preventDefault();
        target.tab.click();
        return;
      }
      const vertical = target.list.getAttribute("aria-orientation") === "vertical";
      const step = rovingStep(event.key, vertical ? "vertical" : "horizontal", isRightToLeft(target.tab));
      if (step === undefined) return;
      event.preventDefault();
      const enabled = tabsOf(target.list).filter(isEnabled);
      const next = enabled[moveIndex(enabled.indexOf(target.tab), step, enabled.length, loop)];
      if (next === undefined) return;
      next.focus({ preventScroll: true });
      if (activation === "automatic") select(target.list, next);
    };

    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeydown);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeydown);
    };
  });
}
