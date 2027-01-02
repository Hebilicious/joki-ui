<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { usePresence } from "../shared/presence.js";
import { TOAST_ITEM, TOAST_REGION } from "./toast-context.js";
import type { ToastData } from "./toaster.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(props: {
    readonly toast: ToastData;
    readonly index: number;
    readonly front: boolean;
    readonly expanded: boolean;
    readonly leaving: boolean;
  }): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "li" });

const region = useFamily(TOAST_REGION, "JokiToast", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToast", "JokiToastRegion");
const root = useTemplateRef<HTMLElement>("root");

const presence = usePresence({
  open: () => !scope.item().leaving,
  element: root,
  onExitComplete: () => region.completeExit(scope.toast().id),
});

onMounted(() => {
  region.registerToastElement(scope.toast().id, root.value);
});

onBeforeUnmount(() => {
  region.registerToastElement(scope.toast().id, null);
});

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented || isInputMethodKeydown(event)) return;
  const current = scope.toast();
  if (!current.dismissible) return;
  event.preventDefault();
  event.stopPropagation();
  region.close(current.id, "escape-key", event);
}

function onPointerdown(event: PointerEvent): void {
  const el = root.value;
  if (!el) return;
  region.startSwipe(scope.toast().id, el, event);
}

const listeners = { onKeydown, onPointerdown };
</script>

<template>
  <component
    :is="props.as"
    ref="root"
    :tabindex="scope.item().leaving ? undefined : 0"
    :inert="scope.item().leaving || undefined"
    :aria-labelledby="scope.hasTitle.value ? scope.titleId : undefined"
    :aria-describedby="scope.hasDescription.value ? scope.descriptionId : undefined"
    :data-state="presence.state.value"
    :data-type="scope.toast().type"
    :data-front="scope.item().index === 0 ? '' : undefined"
    :data-expanded="region.expanded.value ? '' : undefined"
    :style="{
      '--joki-toast-index': String(scope.item().index),
      touchAction: scope.toast().dismissible ? 'none' : undefined,
    }"
    v-bind="listeners"
  >
    <slot
      :toast="scope.toast()"
      :index="scope.item().index"
      :front="scope.item().index === 0"
      :expanded="region.expanded.value"
      :leaving="scope.item().leaving"
    />
  </component>
</template>
