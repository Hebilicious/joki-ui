<script setup lang="ts">
import { inject, onScopeDispose, shallowRef } from "vue";
import { MENUBAR } from "../menubar/menubar-context.js";
import type { PlacementAnchor } from "../shared/use-anchored-placement.js";
import type { PlacementOptions } from "../shared/placement.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import { useJokiMenu } from "./use-joki-menu.js";
import { partElements, provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { MENU, type MenuActionHandler } from "./menu-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly placement?: PlacementOptions | undefined;
    readonly anchor?: PlacementAnchor | undefined;
    readonly returnFocus?: HTMLElement | null | undefined;
    readonly disabled?: boolean | undefined;
    readonly onAction?: MenuActionHandler | undefined;
  }>(),
  { open: undefined, defaultOpen: false, placement: () => ({}), returnFocus: null, disabled: false, onAction: undefined },
);
const emit = defineEmits<{
  "update:open": [open: boolean];
  openChange: [open: boolean, details: CancelableChangeDetails];
}>();

const open = useControllable<boolean>({
  value: () => props.open,
  defaultValue: () => props.defaultOpen,
  onBeforeChange: (next, details) => emit("openChange", next, details),
  onUpdate: (next) => emit("update:open", next),
});

const menubar = inject(MENUBAR, null);
const elements = partElements();
const hasTrigger = shallowRef(false);

function resolvedPlacement(): PlacementOptions {
  if (menubar === null) return props.placement;
  const rtl = isRightToLeft(elements.trigger());
  const defaults: PlacementOptions =
    menubar.orientation() === "vertical"
      ? { side: rtl ? "left" : "right", align: "start" }
      : { side: "bottom", align: "start" };
  return { ...defaults, ...props.placement };
}

const menu = useJokiMenu({
  open: open.model,
  trigger: () => elements.trigger() ?? props.returnFocus,
  panel: elements.panel,
  panelId: () => elements.panelId,
  present: elements.present,
  anchor: () => props.anchor ?? elements.trigger() ?? props.returnFocus,
  placement: resolvedPlacement,
  menubar,
  disabled: () => props.disabled,
});

provideFamily(MENU, {
  elements,
  open: open.model,
  action: () => props.onAction,
  hasTrigger: () => hasTrigger.value,
  registerTrigger() {
    hasTrigger.value = true;
    onScopeDispose(() => {
      hasTrigger.value = false;
    });
  },
  get trigger() {
    return { ...menu.trigger, id: elements.triggerId };
  },
  get panel() {
    return menu.panel;
  },
  item: (key, options) => menu.item(key, options),
  checkboxState: (value, defaultChecked) => menu.checkboxState(value, defaultChecked),
  radioState: (name, defaultValue) => menu.radioState(name, defaultValue),
});
</script>

<template>
  <slot :open="open.value.value" />
</template>
