<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { TOAST_ITEM, TOAST_REGION } from "./toast-context.js";
import { useToastButton } from "./use-joki-toast.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: { readonly pending: boolean; readonly error: unknown }): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly onAction?: ((event?: Event) => unknown) | undefined;
  }>(),
  {
    as: "button",
    onAction: undefined,
  },
);

const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const region = useFamily(TOAST_REGION, "JokiToastClose", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToastClose", "JokiToastRegion");
const button = useToastButton(region, () => scope.toast().id);

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: button.pending.value,
    focusableWhenDisabled: true,
    attrs,
    extra: {
      "data-pending": button.pending.value ? "" : undefined,
      "aria-busy": button.pending.value ? "true" : undefined,
    },
    onPress: (event) => {
      if (!scope.toast().dismissible) return;
      button.run(props.onAction, {
        dismiss: true,
        reason: "close-press",
        event,
      });
    },
  }),
);
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :pending="button.pending.value" :error="button.error.value" />
  </component>
</template>
