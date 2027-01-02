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
import { RESIZABLE, type ResizablePanelState } from "./resizable-context.js";
import { toCSS, type ResizableSize } from "./resizable-layout.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ResizablePanelState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly id?: string | undefined;
    readonly defaultSize?: ResizableSize | undefined;
    readonly minSize?: ResizableSize | undefined;
    readonly maxSize?: ResizableSize | undefined;
    readonly collapsible?: boolean | undefined;
    readonly collapsedSize?: ResizableSize | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    id: undefined,
    defaultSize: undefined,
    minSize: undefined,
    maxSize: undefined,
    collapsible: false,
    collapsedSize: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  collapse: [size: number];
  expand: [size: number];
}>();

const attrs = useAttrs();
const panelEl = useTemplateRef<HTMLElement>("panel");
const resizable = useFamily(RESIZABLE, "JokiResizablePanel", "JokiResizable");
const generatedId = `joki-resizable-panel-${useId()}`;
const panelId = computed(() => props.id ?? generatedId);

let unregister: (() => void) | undefined;

function bind(id: string): void {
  unregister?.();
  unregister = resizable.registerPanel({
    key: id,
    el: () => panelEl.value,
    sizes: () => ({
      defaultSize: props.defaultSize,
      minSize: props.minSize,
      maxSize: props.maxSize,
      collapsible: props.collapsible,
      collapsedSize: props.collapsedSize,
    }),
    syncDom: (size) => {
      panelEl.value?.style.setProperty("--joki-resizable-panel-size", `${size}%`);
    },
    onCollapse: (size) => emit("collapse", size),
    onExpand: (size) => emit("expand", size),
  });
}

onMounted(() => {
  bind(panelId.value);
});

watch(panelId, (nextId) => {
  if (panelEl.value !== null) {
    bind(nextId);
  }
});

watch(
  [
    () => props.defaultSize,
    () => props.minSize,
    () => props.maxSize,
    () => props.collapsible,
    () => props.collapsedSize,
  ],
  () => {
    resizable.notifyPanelSizesChange();
  },
);

onBeforeUnmount(() => {
  unregister?.();
  unregister = undefined;
});

const collapseState = computed(() => resizable.panelCollapseState(panelId.value));
const collapsed = computed(() => collapseState.value !== "expanded");

const bindings = computed(() => {
  const sized = props.defaultSize !== undefined;
  const basis = sized ? toCSS(props.defaultSize) : "0px";
  return mergeProps(
    {
      id: panelId.value,
      "data-orientation": resizable.orientation(),
      "data-state": collapsed.value ? "collapsed" : "expanded",
      inert: collapseState.value === "collapsed-zero" || undefined,
      style: {
        flex: `${sized ? 0 : 1} 1 var(--joki-resizable-panel-size, ${basis})`,
        minWidth: "0",
        minHeight: "0",
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" ref="panel" v-bind="bindings">
    <slot
      :orientation="resizable.orientation()"
      :size="resizable.panelSize(panelId)"
      :collapsed="collapsed"
      :collapsible="props.collapsible"
    />
  </component>
</template>
