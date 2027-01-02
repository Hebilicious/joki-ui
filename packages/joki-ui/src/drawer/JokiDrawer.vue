<script setup lang="ts">
import JokiDialog from "../dialog/JokiDialog.vue";
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { DRAWER, type DrawerSide } from "./drawer-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly side?: DrawerSide | undefined;
    readonly dismissible?: boolean | undefined;
  }>(),
  { open: undefined, defaultOpen: false, side: "bottom", dismissible: true },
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

provideFamily(DRAWER, {
  open: open.model,
  side: () => props.side,
  dismissible: () => props.dismissible,
});

const listeners = {
  "onUpdate:open": (next: boolean) => {
    open.set(next);
  },
};
</script>

<template>
  <JokiDialog :open="open.value.value" :dismissible="props.dismissible" v-bind="listeners">
    <slot :open="open.value.value" />
  </JokiDialog>
</template>
