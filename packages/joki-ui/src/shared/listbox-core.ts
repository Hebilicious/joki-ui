import { nextTick, watch } from "vue";
import { isInputMethodKeydown } from "./input-method.js";
import { rovingStep, rovingTarget, type RovingStep } from "./roving-focus.js";
import { createTypeahead } from "./typeahead.js";

/* A list of options with one active option, and no popup: what Select puts in its popover, and
   what a command palette shows under its input. The caller holds the active option in its own
   state (Select keeps it in its listbox machine) and tells the core whether the list is shown.
   DOM focus never moves onto an option: it stays on the element that owns the list (Select's trigger
   or search field), whose `aria-activedescendant` names the active option. */

export interface ListboxOption {
  readonly label: string;
  readonly disabled?: boolean;
}

export interface ListboxCoreOptions {
  readonly id: string;
  readonly options: () => readonly ListboxOption[];
  readonly active: () => number;
  readonly onMove: (index: number) => void;
  /** Chooses the active option. */
  readonly onCommit: (event?: Event) => void;
  /** Reports the enabled options after they change; `activeAfterOptionsChange` says where the active option goes. */
  readonly onOptionsChange?: (enabled: readonly number[]) => void;
  /** Whether the list is shown. Defaults to always. */
  readonly shown?: () => boolean;
  readonly loop?: () => boolean;
}

export function activeAfterOptionsChange(active: number, enabled: readonly number[]): number {
  return enabled.includes(active) ? active : (enabled[0] ?? -1);
}

function keepFocusInPlace(event: PointerEvent): void {
  event.preventDefault();
}

export function useListboxCore(options: ListboxCoreOptions) {
  const shown = () => options.shown?.() ?? true;
  const typeahead = createTypeahead();

  function enabledIndexes(): number[] {
    return options.options().flatMap((option, index) => (option.disabled ? [] : [index]));
  }

  const optionId = (index: number) => `${options.id}-option-${index}`;

  function move(step: RovingStep): void {
    const next = rovingTarget(enabledIndexes(), options.active(), step, options.loop?.() ?? false);
    if (next !== undefined) options.onMove(next);
  }

  function findTyped(key: string, start: number): number | undefined {
    const labels = options.options().map((option) => (option.disabled ? null : option.label));
    return typeahead.find(key, labels, start);
  }

  function navigate(event: KeyboardEvent): boolean {
    const step = rovingStep(event.key, "vertical", false);
    if (step !== undefined) {
      event.preventDefault();
      move(step);
      return true;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (!isInputMethodKeydown(event)) options.onCommit(event);
      return true;
    }
    return false;
  }

  if (options.onOptionsChange !== undefined) {
    const onOptionsChange = options.onOptionsChange;
    watch(
      () => enabledIndexes().join(),
      () => onOptionsChange(enabledIndexes()),
    );
  }
  watch([options.active, shown], async ([index, isShown]) => {
    if (!isShown || index < 0) return;
    await nextTick();
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  });

  return {
    enabledIndexes,
    move,
    findTyped,
    navigate,
    activeDescendant: () => (shown() && options.active() >= 0 ? optionId(options.active()) : undefined),
    get listbox() {
      return { id: options.id, role: "listbox" };
    },
    option(index: number, chosen: boolean) {
      const option = options.options()[index];
      return {
        id: optionId(index),
        role: "option",
        tabindex: -1,
        "aria-selected": chosen,
        "aria-disabled": option?.disabled ? ("true" as const) : undefined,
        "data-state": chosen ? "checked" : "unchecked",
        "data-highlighted": options.active() === index ? "" : undefined,
        "data-disabled": option?.disabled ? "" : undefined,
        onPointerdown: keepFocusInPlace,
        onPointermove: () => {
          if (!option?.disabled && options.active() !== index) options.onMove(index);
        },
        onClick: (event: MouseEvent) => {
          if (option?.disabled) return;
          options.onMove(index);
          options.onCommit(event);
        },
      };
    },
  };
}

export type ListboxCore = ReturnType<typeof useListboxCore>;
