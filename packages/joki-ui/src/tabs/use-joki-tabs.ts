/* Tabs: a tab list whose arrow keys move between tabs, and one panel per tab. Every panel stays in the page, hidden
   while its tab isn't selected, so find in page, search engines and copies of the page read them all.

   The options, the tab stop rule and adopting the selection that the server HTML shows follow the design of ui-sdk's
   tabs (https://github.com/vercel-labs/ui, packages/core/src/components/tabs/tabs.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { tabsMachine } from "./tabs-machine.js";
import { computed, onMounted, onScopeDispose, shallowRef, watch } from "vue";
import { createCancelableDetails, createReconciler, type CancelableChangeDetails } from "../shared/controllable.js";
import { idPart } from "../shared/id-part.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { createRovingFocus, tabStopIndex } from "../shared/roving-focus.js";

/** Which arrow keys move between tabs: Left and Right, or Up and Down. */
export type TabsOrientation = "horizontal" | "vertical";

/** `automatic` selects a tab as soon as an arrow key focuses it; `manual` waits for Enter, Space or a click. */
export type TabsActivation = "automatic" | "manual";

export interface JokiTabsOptions {
  /** The base of every id the family gives its elements. */
  readonly id: string;
  /** The value the owner binds, or `undefined` to let the tabs pick the first enabled tab. */
  readonly modelValue: () => string | undefined;
  readonly defaultValue?: () => string | undefined;
  /** Reports a new selection to the owner. */
  readonly onBeforeChange?: ((value: string, details: CancelableChangeDetails) => void) | undefined;
  readonly onChange: (value: string) => void;
  readonly orientation: () => TabsOrientation;
  readonly activation: () => TabsActivation;
  readonly loop: () => boolean;
  readonly hiddenUntilFound: () => boolean;
}

export interface JokiTabOptions {
  readonly value: string;
  readonly disabled: () => boolean;
  /** The element the tab renders, such as `button` or `a`. */
  readonly as: () => PolymorphicAs;
}

export interface JokiTabsPanelOptions {
  readonly value: string;
  /** Overrides the tabs' `hiddenUntilFound` for this panel. */
  readonly hiddenUntilFound: () => boolean | undefined;
}

interface RegisteredTab {
  readonly value: string;
  readonly disabled: () => boolean;
}

/**
 * The value of the tab the page's HTML shows selected before hydration: the one the server rendered, or the one an
 * inline script chose since. `undefined` on the server, and on a client render, which has no HTML to adopt.
 */
function selectedInPage(listId: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const tab = document.getElementById(listId)?.querySelector('[role="tab"][aria-selected="true"]');
  return tab?.getAttribute("data-value") ?? undefined;
}

export function useJokiTabs(options: JokiTabsOptions) {
  const listId = `${options.id}-list`;
  const tabId = (value: string) => `${options.id}-tab-${idPart(value)}`;
  const panelId = (value: string) => `${options.id}-panel-${idPart(value)}`;

  // Hydration must render what the page shows, so the tab chosen before hydration wins over the bound value; the
  // owner hears of it once the tabs have mounted.
  const isControlled = () => options.modelValue() !== undefined;
  const reconciler = createReconciler();
  const adopted = selectedInPage(listId);
  const actor = useActorRef(tabsMachine, {
    input: { initial: adopted ?? options.modelValue() ?? options.defaultValue?.(), change: options.onChange },
  });
  const chosen = useSelector(actor, (snapshot) => snapshot.context.chosen);
  const focused = useSelector(actor, (snapshot) => snapshot.context.focused);
  const registering = useSelector(actor, (snapshot) => snapshot.matches("registering"));

  // Tabs register in their setup, in document order, so the server and the hydrating client agree on the default.
  const tabs = shallowRef<readonly RegisteredTab[]>([]);
  const hasTab = (value: string) => tabs.value.some((tab) => tab.value === value);
  const isEnabled = (value: string) => tabs.value.some((tab) => tab.value === value && !tab.disabled());

  // A bound value no tab has leaves the selection as it is: several groups can share one choice, and a group without
  // the tab chosen in another keeps its own. The check waits for the render, so a tab added with its value counts.
  watch(
    options.modelValue,
    (value, previous) => {
      if (value !== undefined) {
        if (hasTab(value)) actor.send({ type: "MODEL", value });
      } else if (previous !== undefined) {
        const seed = options.defaultValue?.();
        actor.send({ type: "RESET", value: seed !== undefined && hasTab(seed) ? seed : undefined });
      }
    },
    { flush: "post" },
  );
  const selected = computed(() => chosen.value ?? tabs.value.find((tab) => !tab.disabled())?.value);

  onMounted(() => {
    const listEl = document.getElementById(listId) as (HTMLElement & { __jokiTabsHydrated?: boolean }) | null;
    if (listEl !== null) listEl.__jokiTabsHydrated = true;
    actor.send({ type: "MOUNT", known: chosen.value !== undefined && hasTab(chosen.value) });
    if (adopted !== undefined && hasTab(adopted)) {
      const bound = options.modelValue();
      const expected = bound ?? options.defaultValue?.() ?? tabs.value.find((tab) => !tab.disabled())?.value;
      if (adopted !== expected) {
        if (options.onBeforeChange !== undefined) {
          const details = createCancelableDetails();
          options.onBeforeChange(adopted, details);
          if (details.canceled) {
            actor.send({ type: "RESET", value: expected !== undefined && hasTab(expected) ? expected : undefined });
            return;
          }
        }
        options.onChange(adopted);
        if (bound !== undefined) {
          reconciler.schedule(() => {
            const current = options.modelValue();
            if (current !== undefined && current !== adopted) {
              actor.send({ type: "RESET", value: hasTab(current) ? current : undefined });
            }
          });
        }
      }
    }
  });
  const tabStop = computed(() => {
    const value = selected.value;
    const known = value !== undefined && hasTab(value);
    if (focused.value === undefined && value !== undefined && !known && registering.value) return value;
    const candidates = tabs.value.map((tab) => ({ disabled: tab.disabled(), preferred: tab.value === value }));
    const remembered = tabs.value.findIndex((tab) => tab.value === focused.value);
    return tabs.value[tabStopIndex(candidates, remembered)]?.value;
  });

  const roving = createRovingFocus({
    items: () => [...(document.getElementById(listId)?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])],
    orientation: options.orientation,
    loop: options.loop,
  });

  function select(value: string): void {
    if (!isEnabled(value) || value === selected.value) return;
    if (options.onBeforeChange !== undefined) {
      const details = createCancelableDetails();
      options.onBeforeChange(value, details);
      if (details.canceled) return;
    }
    if (isControlled()) {
      options.onChange(value);
      return;
    }
    actor.send({ type: "SELECT", value });
  }

  function tabOf(target: EventTarget | null): HTMLElement | undefined {
    const tab = target instanceof Element ? target.closest<HTMLElement>('[role="tab"]') : null;
    return tab?.closest('[role="tablist"]')?.id === listId ? tab : undefined;
  }

  function handleListKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tab = tabOf(event.target);
    if (tab === undefined) return;
    // Native buttons click on Enter and Space, and links with href on Enter; other elements need synthetic clicks.
    const needsSyntheticClick =
      (event.key === " " && tab.tagName !== "BUTTON") ||
      (event.key === "Enter" && tab.tagName !== "BUTTON" && !(tab.tagName === "A" && tab.hasAttribute("href")));
    if (needsSyntheticClick) {
      event.preventDefault();
      tab.click();
      return;
    }
    if (!roving.keydown(event, tab) || options.activation() === "manual") return;
    const value = tabOf(document.activeElement)?.dataset.value;
    if (value !== undefined) select(value);
  }

  function focus(): void {
    if (typeof document === "undefined") return;
    const list = document.getElementById(listId);
    if (list === null) return;
    const target =
      list.querySelector<HTMLElement>('[role="tab"][tabindex="0"]') ??
      list.querySelector<HTMLElement>('[role="tab"]:not([aria-disabled="true"])');
    target?.focus();
  }

  return {
    selected: () => selected.value,
    focus,
    get list() {
      const orientation = options.orientation();
      return {
        id: listId,
        role: "tablist",
        "data-joki-tabs": "",
        "aria-orientation": orientation === "vertical" ? "vertical" : undefined,
        "data-orientation": orientation,
        onKeydown: handleListKeydown,
        onFocusout: (event: FocusEvent) => {
          if (tabOf(event.relatedTarget) === undefined) actor.send({ type: "LEAVE" });
        },
      };
    },
    /** Registers a tab for as long as its component lives. Call it in the tab's setup. */
    registerTab(tab: JokiTabOptions): void {
      const entry: RegisteredTab = { value: tab.value, disabled: tab.disabled };
      tabs.value = [...tabs.value, entry];
      onScopeDispose(() => {
        tabs.value = tabs.value.filter((other) => other !== entry);
      });
    },
    tab(tab: JokiTabOptions) {
      const isSelected = selected.value === tab.value;
      const disabled = tab.disabled();
      const element = tab.as();
      const fragment = `#${panelId(tab.value)}`;
      return {
        id: tabId(tab.value),
        role: "tab",
        // On a link, `type` names the linked file's kind; a link points at its panel, so it works before hydration.
        type: isTag(element, "button") ? "button" : undefined,
        href: isTag(element, "a") ? fragment : undefined,
        tabindex: tabStop.value === tab.value ? 0 : -1,
        "aria-selected": isSelected ? "true" : "false",
        "aria-controls": panelId(tab.value),
        "aria-disabled": disabled ? "true" : undefined,
        "data-state": isSelected ? "active" : "inactive",
        "data-disabled": disabled ? "" : undefined,
        "data-orientation": options.orientation(),
        "data-value": tab.value,
        onFocus: () => {
          actor.send({ type: "FOCUS", value: tab.value });
        },
        onClick: (event: MouseEvent) => {
          // A link to its own panel is the fallback before hydration; once hydrated, selecting shows the panel.
          if (event.currentTarget instanceof Element && event.currentTarget.getAttribute("href") === fragment) {
            event.preventDefault();
          }
          select(tab.value);
        },
      };
    },
    panel(panel: JokiTabsPanelOptions) {
      const isSelected = selected.value === panel.value;
      const untilFound = panel.hiddenUntilFound() ?? options.hiddenUntilFound();
      return {
        id: panelId(panel.value),
        role: "tabpanel",
        tabindex: 0,
        "aria-labelledby": tabId(panel.value),
        hidden: isSelected ? undefined : untilFound ? "until-found" : true,
        "data-joki-hidden": untilFound ? "until-found" : undefined,
        "data-state": isSelected ? "active" : "inactive",
        "data-orientation": options.orientation(),
        // Find in page matched text in this hidden panel, and the browser showed it: its tab selects.
        onBeforematch: () => select(panel.value),
      };
    },
  };
}

export type JokiTabs = ReturnType<typeof useJokiTabs>;
