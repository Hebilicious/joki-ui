<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import JokiToast from "./JokiToast.vue";
import JokiToastAction from "./JokiToastAction.vue";
import JokiToastClose from "./JokiToastClose.vue";
import JokiToastDescription from "./JokiToastDescription.vue";
import JokiToastTitle from "./JokiToastTitle.vue";
import ToastScope from "./ToastScope.vue";
import { TOAST_REGION } from "./toast-context.js";
import type { ToastAlign, ToastData, ToastItem, ToastSide, Toaster } from "./toaster.js";
import { useJokiToast } from "./use-joki-toast.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly toast: ToastData; readonly item: ToastItem }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly toaster?: Toaster | undefined;
    readonly side?: ToastSide;
    readonly align?: ToastAlign;
    readonly maxVisible?: number;
    readonly expanded?: boolean;
    readonly shortcut?: string | null;
    readonly as?: string;
  }>(),
  {
    toaster: undefined,
    side: "bottom",
    align: "end",
    maxVisible: 3,
    expanded: false,
    shortcut: "F6",
    as: "section",
  },
);

const attrs = useAttrs();
const region = useTemplateRef<HTMLElement>("region");

const VISUALLY_HIDDEN = {
  position: "fixed",
  width: "1px",
  height: "1px",
  padding: "0",
  margin: "-1px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
  border: "0",
} as const;

const toastRegion = useJokiToast({
  region,
  toaster: () => props.toaster,
  side: () => props.side,
  align: () => props.align,
  maxVisible: () => props.maxVisible,
  expanded: () => props.expanded,
  shortcut: () => props.shortcut,
  explicitLabel: () => {
    const label = attrs["aria-label"];
    return typeof label === "string" && label.length > 0 ? label : undefined;
  },
});

provideFamily(TOAST_REGION, {
  items: toastRegion.items,
  expanded: toastRegion.expanded,
  registerToastElement: toastRegion.registerToastElement,
  registerPartElement: toastRegion.registerPartElement,
  completeExit: toastRegion.completeExit,
  close: toastRegion.close,
  startSwipe: toastRegion.startSwipe,
  hold: toastRegion.hold,
  release: toastRegion.release,
  focus: toastRegion.focus,
  pause: toastRegion.pause,
  resume: toastRegion.resume,
});

const regionAttrs = computed(() => {
  const { "aria-label": _label, ...rest } = attrs;
  return mergeProps(
    {
      popover: "manual",
      "data-joki-panel": "",
      role: toastRegion.hasToasts.value ? "region" : undefined,
      "aria-label": toastRegion.regionLabel.value,
      "aria-keyshortcuts": toastRegion.ariaKeyshortcuts.value,
      "data-side": props.side,
      "data-align": props.align,
      "data-expanded": toastRegion.expanded.value ? "" : undefined,
      style: { "--joki-toast-count": String(toastRegion.activeCount.value) },
      ...toastRegion.listeners,
    },
    rest,
  );
});

defineExpose({
  focus: toastRegion.focus,
  pause: toastRegion.pause,
  resume: toastRegion.resume,
});
</script>

<template>
  <component :is="props.as" ref="region" v-bind="regionAttrs">
    <div role="status" aria-live="polite" aria-atomic="true" :style="VISUALLY_HIDDEN">
      {{ toastRegion.politeAnnouncement.value }}
    </div>
    <div role="alert" aria-live="assertive" aria-atomic="true" :style="VISUALLY_HIDDEN">
      {{ toastRegion.assertiveAnnouncement.value }}
    </div>
    <ol>
      <ToastScope v-for="item in toastRegion.items.value" :key="item.toast.id" :item="item">
        <slot :toast="item.toast" :item="item">
          <JokiToast>
            <JokiToastTitle v-if="item.toast.title !== undefined" />
            <JokiToastDescription v-if="item.toast.description !== undefined" />
            <JokiToastAction v-if="item.toast.action !== undefined" />
            <JokiToastClose v-if="item.toast.cancel !== undefined" :action="item.toast.cancel.onCancel">
              {{ item.toast.cancel.label }}
            </JokiToastClose>
          </JokiToast>
        </slot>
      </ToastScope>
    </ol>
  </component>
</template>
