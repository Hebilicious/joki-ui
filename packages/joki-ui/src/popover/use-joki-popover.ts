import { computed, nextTick, onBeforeUnmount, onMounted, toValue, useId, watch, type MaybeRefOrGetter, type Ref } from "vue";
import { useActorRef } from "@xstate/vue";
import { focusMachine } from "./focus-machine.js";
import type { PlacementOptions } from "../shared/placement.js";
import { useAnchoredPlacement, type PlacementAnchor } from "../shared/use-anchored-placement.js";

export interface JokiPopoverOptions {
  readonly open: Ref<boolean>;
  readonly trigger: MaybeRefOrGetter<HTMLElement | null>;
  readonly panel: MaybeRefOrGetter<HTMLElement | null>;
  readonly anchor?: MaybeRefOrGetter<PlacementAnchor>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions>;
  readonly focusOnOpen?: () => boolean;
  readonly focusPanel?: () => void;
  readonly restoreFocus?: (trigger: HTMLElement) => void;
  readonly triggerTogglesOpen?: () => boolean;
  readonly isInside?: (target: Node) => boolean;
  readonly role?: MaybeRefOrGetter<"dialog" | "region" | "menu" | "listbox">;
  readonly panelId?: MaybeRefOrGetter<string>;
  readonly present?: MaybeRefOrGetter<boolean> | undefined;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function useJokiPopover(options: JokiPopoverOptions) {
  const fallbackPanelId = `joki-popover-${useId()}`;
  const panelId = () => toValue(options.panelId) ?? fallbackPanelId;
  const anchorName = `--${panelId().replace(/[^\w-]/g, "-")}-anchor`;
  const role = () => toValue(options.role) ?? "dialog";
  const state = computed(() => (options.open.value ? "open" : "closed"));

  useAnchoredPlacement(
    () => (options.anchor === undefined ? toValue(options.trigger) : toValue(options.anchor)),
    () => toValue(options.panel),
    () => options.open.value || toValue(options.present) === true,
    () => toValue(options.placement) ?? {},
    anchorName,
  );

  function dismissFromOutside(event: PointerEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (
      toValue(options.panel)?.contains(target) ||
      toValue(options.trigger)?.contains(target) ||
      options.isInside?.(target) === true
    ) {
      return;
    }
    options.open.value = false;
  }

  const focus = useActorRef(focusMachine);

  function focusPanel(): void {
    const panel = toValue(options.panel);
    (panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel)?.focus({ preventScroll: true });
  }

  function rendered(): void {
    focus.send({ type: "RENDERED", open: options.open.value });
  }

  function openByArrow(target: () => void): void {
    focus.send({ type: "ARROW", focus: target });
    options.open.value = true;
    // Also settle a request the owner declined, or an arrow on an already open menu.
    void nextTick(rendered);
  }

  watch(
    () => options.open.value,
    (open, wasOpen) => {
      if (open) {
        document.addEventListener("pointerdown", dismissFromOutside, true);
        if (!focus.getSnapshot().matches("waiting")) {
          focus.send({
            type: "OPEN",
            focus: options.focusOnOpen?.() === false ? undefined : (options.focusPanel ?? focusPanel),
          });
          void nextTick(rendered);
        }
        return;
      }
      focus.send({ type: "CLOSE" });
      document.removeEventListener("pointerdown", dismissFromOutside, true);
      const panel = toValue(options.panel);
      const trigger = toValue(options.trigger);
      if (wasOpen && panel !== null && trigger !== null && panel.contains(document.activeElement)) {
        if (options.restoreFocus !== undefined) options.restoreFocus(trigger);
        else trigger.focus({ preventScroll: true });
      }
    },
  );
  onMounted(() => {
    if (options.open.value) document.addEventListener("pointerdown", dismissFromOutside, true);
  });
  onBeforeUnmount(() => document.removeEventListener("pointerdown", dismissFromOutside, true));

  const trigger = computed(() => ({
    // No `aria-haspopup` value describes a region; `aria-expanded` and `aria-controls` still connect them.
    "aria-haspopup": role() === "region" ? undefined : role(),
    "aria-expanded": options.open.value,
    "aria-controls": panelId(),
    "data-state": state.value,
    onClick: () => {
      if (options.triggerTogglesOpen?.() === false) return;
      options.open.value = !options.open.value;
    },
  }));
  const panel = computed(() => ({ id: panelId(), role: role(), tabindex: -1, "data-state": state.value }));

  return {
    get panelId() {
      return panelId();
    },
    openByArrow,
    get trigger() {
      return trigger.value;
    },
    get panel() {
      return panel.value;
    },
  };
}
