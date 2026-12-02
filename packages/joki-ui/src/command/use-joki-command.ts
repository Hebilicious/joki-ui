import { shallowRef, useId, watch } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { activeAfterOptionsChange, useListboxCore, type ListboxOption } from "../shared/listbox-core.js";

/* A filter field over a list of results that is always shown, like a command palette: DOM focus stays
   in the field, whose `aria-activedescendant` names the highlighted result. The app filters the
   results itself and passes them in; the command only moves the highlight and reports a choice.
   The design follows ui-sdk's Command (https://github.com/vercel-labs/ui, packages/core/src/components/
   command, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). */

export interface JokiCommandOptions {
  /** The results, already filtered by the app. */
  readonly items: () => readonly ListboxOption[];
  /** Whether the arrow keys wrap from the last result to the first, and back. */
  readonly loop: () => boolean;
  /** Chooses the result at `index`. */
  readonly onSelect: (index: number) => void;
}

/**
 * Whether a pointer event comes from a pointer that moved. A browser may report a pointer move with no
 * movement when the list changes or scrolls under a pointer that rests on it; that move must not take
 * the highlight from the keyboard. A finger never highlights: it scrolls past results, it doesn't point.
 */
function createPointerMoveGuard() {
  let last: { readonly x: number; readonly y: number } | undefined;
  return (event: PointerEvent): boolean => {
    const moved = last === undefined || last.x !== event.clientX || last.y !== event.clientY;
    last = { x: event.clientX, y: event.clientY };
    return moved && event.pointerType !== "touch";
  };
}

export function useJokiCommand(options: JokiCommandOptions) {
  const listId = `joki-command-${useId()}`;
  const highlighted = shallowRef(-1);
  const pointerMoved = createPointerMoveGuard();

  const core = useListboxCore({
    id: listId,
    options: options.items,
    active: () => highlighted.value,
    onMove: (index) => {
      highlighted.value = index;
    },
    onCommit: () => {
      if (highlighted.value >= 0) options.onSelect(highlighted.value);
    },
    onOptionsChange: (enabled) => {
      highlighted.value = activeAfterOptionsChange(highlighted.value, enabled);
    },
    loop: options.loop,
  });

  // New results highlight their first enabled result, so Enter chooses the best match.
  watch(
    options.items,
    () => {
      highlighted.value = core.enabledIndexes()[0] ?? -1;
    },
    { immediate: true },
  );

  return {
    get count() {
      return options.items().length;
    },
    /** The field's bindings; `clear` empties the query, for Escape. */
    input(query: () => string, clear: () => void) {
      return {
        role: "combobox",
        autocomplete: "off",
        autocapitalize: "none",
        spellcheck: "false" as const,
        "aria-expanded": "true" as const,
        "aria-controls": listId,
        "aria-autocomplete": "list" as const,
        "aria-activedescendant": core.activeDescendant(),
        onKeydown: (event: KeyboardEvent) => {
          if (core.navigate(event)) return;
          // With an empty field, Escape is left to the page, such as to close the dialog the command sits in.
          if (event.key === "Escape" && query() !== "" && !isInputMethodKeydown(event)) {
            event.preventDefault();
            clear();
          }
        },
      };
    },
    get list() {
      return core.listbox;
    },
    item(index: number) {
      const option = core.option(index, highlighted.value === index);
      return {
        ...option,
        onPointermove: (event: PointerEvent) => {
          if (pointerMoved(event)) option.onPointermove();
        },
      };
    },
  };
}
