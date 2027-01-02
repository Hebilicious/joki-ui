import { useActorRef, useSelector } from "@xstate/vue";
import { computed, toValue, useId, watch, type MaybeRefOrGetter } from "vue";
import { listboxMachine } from "./listbox-machine.js";
import { createCancelableDetails, type CancelableChangeDetails } from "../shared/controllable.js";
import { useListboxCore, type ListboxOption } from "../shared/listbox-core.js";
import type { PlacementOptions } from "../shared/placement.js";
import { isTypeaheadKey } from "../shared/typeahead.js";
import { useJokiPopover } from "../popover/use-joki-popover.js";

export interface JokiListboxOptions {
  readonly trigger: MaybeRefOrGetter<HTMLElement | null>;
  readonly panel: MaybeRefOrGetter<HTMLElement | null>;
  readonly options: () => readonly ListboxOption[];
  readonly selected: () => number;
  readonly onCommit: (index: number) => void;
  readonly onOpenChange?: ((open: boolean, details: CancelableChangeDetails) => void) | undefined;
  readonly searchable?: MaybeRefOrGetter<boolean>;
  readonly disabled?: MaybeRefOrGetter<boolean>;
  readonly readonly?: MaybeRefOrGetter<boolean>;
  readonly required?: MaybeRefOrGetter<boolean>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions>;
  readonly present?: MaybeRefOrGetter<boolean>;
}

/** The listbox core in a popover: the machine holds whether it is open and which option is active. */
export function useJokiListbox(options: JokiListboxOptions) {
  const isDisabled = () => toValue(options.disabled) === true;
  const isReadonly = () => toValue(options.readonly) === true;
  const isBlocked = () => isDisabled() || isReadonly();
  const actor = useActorRef(listboxMachine, {
    input: {
      commit: (index) => options.onCommit(index),
      canOpenChange: (next) => {
        if (options.onOpenChange === undefined) return true;
        const details = createCancelableDetails();
        options.onOpenChange(next, details);
        return !details.canceled;
      },
      blocked: isBlocked(),
    },
  });
  const isOpen = useSelector(actor, (snapshot) => snapshot.matches("open"));
  const active = useSelector(actor, (snapshot) => snapshot.context.active);
  const searchable = () => toValue(options.searchable) === true;
  const panelId = `joki-popover-${useId()}`;

  function openAt(index: number): void {
    const enabled = core.enabledIndexes();
    actor.send({ type: "OPEN", index: enabled.includes(index) ? index : (enabled[0] ?? -1) });
  }

  watch(
    isBlocked,
    (blocked) => {
      actor.send({ type: "SET_BLOCKED", blocked });
    },
    { flush: "sync" },
  );

  const popover = useJokiPopover({
    open: computed({
      get: () => isOpen.value,
      set: (open) => (open ? openAt(options.selected()) : actor.send({ type: "CLOSE" })),
    }),
    trigger: options.trigger,
    panel: options.panel,
    placement: () => toValue(options.placement) ?? {},
    role: "listbox",
    focusOnOpen: searchable,
    panelId,
    present: options.present,
  });

  const core = useListboxCore({
    id: panelId,
    options: options.options,
    active: () => active.value,
    onMove: (index) => actor.send({ type: "MOVE", index }),
    onCommit: () => actor.send({ type: "COMMIT" }),
    onOptionsChange: (enabled) => actor.send({ type: "OPTIONS_CHANGED", enabled }),
    shown: () => isOpen.value,
  });

  function findTyped(key: string): void {
    const match = core.findTyped(key, isOpen.value ? active.value : options.selected());
    if (match === undefined) return;
    if (isOpen.value) actor.send({ type: "MOVE", index: match });
    else openAt(match);
  }

  function navigate(event: KeyboardEvent): boolean {
    if (core.navigate(event)) return true;
    if (event.key === "Tab") {
      actor.send({ type: "CLOSE" });
      return true;
    }
    return false;
  }

  const isTypeahead = (event: KeyboardEvent) => event.key !== " " && isTypeaheadKey(event);

  /** Keys for the open list of a select-only control, pressed while DOM focus stays on its trigger. */
  function handleOpenListKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      actor.send({ type: "CLOSE" });
      return;
    }
    if (event.key === " ") {
      event.preventDefault();
      actor.send({ type: "COMMIT" });
      return;
    }
    if (navigate(event)) return;
    if (isTypeahead(event)) findTyped(event.key);
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (isBlocked()) return;
    if (isOpen.value) {
      if (searchable()) {
        if (event.key === "Escape") {
          event.preventDefault();
          actor.send({ type: "CLOSE" });
        }
        return;
      }
      handleOpenListKeydown(event);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openAt(options.selected());
      if (event.key === "ArrowUp" && options.selected() < 0) core.move("last");
      return;
    }
    if (!searchable() && isTypeahead(event)) findTyped(event.key);
  }

  // Focus lands on the panel only when a pointer presses its padding; its keys then work as on the trigger.
  // A searchable select's keys come from its search field, which bubble here too, so they are left to it.
  function handlePanelKeydown(event: KeyboardEvent): void {
    if (!searchable()) handleOpenListKeydown(event);
  }

  return {
    panelId: popover.panelId,
    get isOpen() {
      return isOpen.value;
    },
    close: () => actor.send({ type: "CLOSE" }),
    get trigger() {
      const required = toValue(options.required) === true;
      return {
        ...popover.trigger,
        role: searchable() ? undefined : "combobox",
        "aria-haspopup": "listbox",
        "aria-disabled": isDisabled() ? ("true" as const) : undefined,
        "aria-readonly": isReadonly() ? ("true" as const) : undefined,
        "aria-required": required ? ("true" as const) : undefined,
        "data-disabled": isDisabled() ? "" : undefined,
        "data-readonly": isReadonly() ? "" : undefined,
        "data-required": required ? "" : undefined,
        // A select-only trigger keeps DOM focus while its list is open, and names the active option.
        "aria-activedescendant": searchable() ? undefined : core.activeDescendant(),
        onKeydown: handleTriggerKeydown,
      };
    },
    get panel() {
      return { "data-state": popover.panel["data-state"], tabindex: -1, onKeydown: handlePanelKeydown };
    },
    get listbox() {
      return core.listbox;
    },
    get search() {
      return {
        role: "combobox",
        "aria-expanded": isOpen.value,
        "aria-controls": popover.panelId,
        "aria-autocomplete": "list" as const,
        "aria-activedescendant": core.activeDescendant(),
        onKeydown: (event: KeyboardEvent) => void navigate(event),
      };
    },
    option: core.option,
  };
}
