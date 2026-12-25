import { nextTick, watch } from "vue";
import { isInputMethodKeydown } from "./input-method.js";
import { moveIndex, rovingStep, rovingTarget, type RovingStep } from "./roving-focus.js";
import { createTypeahead } from "./typeahead.js";

export const LISTBOX_PAGE_SIZE = 10;

export type ListboxStep = RovingStep | number;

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
  /** The listbox element's `id`; each option's `id` is made from it. */
  readonly id: string;
  readonly options: () => readonly ListboxOption[];
  /** The index of the active option, or -1. */
  readonly active: () => number;
  /** Makes an enabled option the active one. */
  readonly onMove: (index: number) => void;
  /** Chooses the active option. */
  readonly onCommit: (event?: Event) => void;
  /** Reports the enabled options after they change; `activeAfterOptionsChange` says where the active option goes. */
  readonly onOptionsChange?: (enabled: readonly number[]) => void;
  /** Whether the list is shown. Defaults to always. */
  readonly shown?: () => boolean;
  /** Whether a step past either end wraps around to the other end. Defaults to `false`. */
  readonly loop?: () => boolean;
}

/** The active option once the enabled options change: it stays while it is enabled, else the first enabled one. */
export function activeAfterOptionsChange(active: number, enabled: readonly number[]): number {
  return enabled.includes(active) ? active : (enabled[0] ?? -1);
}

export function stepListboxIndex(
  options: readonly ListboxOption[],
  current: number,
  step: ListboxStep,
  loop: boolean,
): number {
  const enabled = options.flatMap((option, index) => (option.disabled ? [] : [index]));
  if (enabled.length === 0) return -1;
  if (step === "first") return enabled[0]!;
  if (step === "last") return enabled[enabled.length - 1]!;

  const pos = enabled.indexOf(current);
  if (pos !== -1) {
    if (step === 1 || step === -1) return enabled[moveIndex(pos, step, enabled.length, loop)]!;
    const clamped = Math.min(Math.max(pos + step, 0), enabled.length - 1);
    return enabled[clamped]!;
  }

  if (current >= 0 && current < options.length) {
    if (step > 0) {
      const firstAfter = enabled.findIndex((index) => index > current);
      if (firstAfter !== -1) {
        return enabled[Math.min(firstAfter + step - 1, enabled.length - 1)]!;
      }
      return step === 1 && loop ? enabled[0]! : -1;
    }
    let lastBefore = -1;
    for (let i = enabled.length - 1; i >= 0; i--) {
      if (enabled[i]! < current) {
        lastBefore = i;
        break;
      }
    }
    if (lastBefore !== -1) {
      return enabled[Math.max(lastBefore + step + 1, 0)]!;
    }
    return step === -1 && loop ? enabled[enabled.length - 1]! : -1;
  }

  return step > 0 ? enabled[0]! : enabled[enabled.length - 1]!;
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

  /** Moves the active option by a step among the enabled ones, stopping at either end unless `loop` wraps it. */
  function move(step: RovingStep): void {
    const next = rovingTarget(enabledIndexes(), options.active(), step, options.loop?.() ?? false);
    if (next !== undefined) options.onMove(next);
  }

  /** The enabled option, going round from `start`, whose label starts with the text typed so far. */
  function findTyped(key: string, start: number): number | undefined {
    const labels = options.options().map((option) => (option.disabled ? null : option.label));
    return typeahead.find(key, labels, start);
  }

  /** Handles arrow keys, Home, End and Enter, and says whether the key was the list's. */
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
    /** The `aria-activedescendant` of the element that keeps focus while the list is used. */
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
