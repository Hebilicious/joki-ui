<script setup lang="ts">
import {
  computed,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  useAttrs,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useFamily } from "../shared/context.js";
import { RESIZABLE, type ResizableHandleState } from "./resizable-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ResizableHandleState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    disabled: false,
    as: "div",
  },
);

const emit = defineEmits<{
  draggingChange: [dragging: boolean];
}>();

const attrs = useAttrs();
const handleEl = useTemplateRef<HTMLElement>("handle");
const resizable = useFamily(RESIZABLE, "JokiResizableHandle", "JokiResizable");
const key = useId();

let unregister: (() => void) | undefined;

onMounted(() => {
  unregister = resizable.registerHandle({
    key,
    el: () => handleEl.value,
    disabled: () => props.disabled,
    onDraggingChange: (dragging) => emit("draggingChange", dragging),
  });
});

watch(
  () => props.disabled,
  () => {
    resizable.notifyHandleDisabledChange(key);
  },
);

onBeforeUnmount(() => {
  unregister?.();
  unregister = undefined;
});

const value = computed(() => resizable.handleValue(key));
const disabled = computed(() => resizable.disabled() || props.disabled);
const dragging = computed(() => resizable.handleDragging(key));
const hovering = computed(() => resizable.handleHovering(key));

const bindings = computed(() => {
  const currentValue = value.value;
  const focusable = currentValue !== null && !currentValue.disabled && !disabled.value;
  return mergeProps(
    {
      role: "separator",
      tabindex: focusable ? 0 : undefined,
      "aria-orientation": resizable.orientation() === "horizontal" ? "vertical" : "horizontal",
      "aria-controls": currentValue?.panel,
      "aria-valuenow": currentValue !== null ? Math.round(currentValue.now) : undefined,
      "aria-valuemin": currentValue !== null ? Math.round(currentValue.min) : undefined,
      "aria-valuemax": currentValue !== null ? Math.round(currentValue.max) : undefined,
      "aria-disabled": disabled.value ? "true" : undefined,
      "data-orientation": resizable.orientation(),
      "data-state": dragging.value ? "dragging" : hovering.value ? "hovering" : "idle",
      "data-disabled": disabled.value ? "" : undefined,
      "data-dragging": dragging.value ? "" : undefined,
      "data-hovering": hovering.value ? "" : undefined,
      style: {
        flex: "none",
        touchAction: "none",
        userSelect: "none",
      },
      onKeydown: (event: KeyboardEvent) => {
        if (handleEl.value !== null) {
          resizable.onHandleKeydown(event, key, handleEl.value);
        }
      },
      onKeyup: (event: KeyboardEvent) => resizable.onHandleKeyup(event),
      onFocusout: () => resizable.onHandleFocusout(),
      onDblclick: (event: MouseEvent) => resizable.onHandleDblclick(event, key),
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" ref="handle" v-bind="bindings">
    <slot
      :orientation="resizable.orientation()"
      :disabled="disabled"
      :dragging="dragging"
      :hovering="hovering"
    />
  </component>
</template>
