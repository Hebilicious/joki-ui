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
    readonly dismiss?: boolean | undefined;
  }>(),
  {
    as: undefined,
    onAction: undefined,
    dismiss: undefined,
  },
);

const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const region = useFamily(TOAST_REGION, "JokiToastAction", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToastAction", "JokiToastRegion");
const button = useToastButton(region, () => scope.toast().id);

const href = computed(() => scope.toast().action?.href);
const tag = computed<PolymorphicAs>(() => props.as ?? (href.value ? "a" : "button"));

const bindings = computed(() =>
  buildActionBindings({
    as: tag.value,
    element: element.value,
    disabled: button.pending.value,
    focusableWhenDisabled: true,
    attrs,
    extra: {
      href: href.value,
      "data-pending": button.pending.value ? "" : undefined,
      "aria-busy": button.pending.value ? "true" : undefined,
    },
    onPress: (event) => {
      const action = scope.toast().action;
      button.run(props.onAction ?? action?.onAction, {
        dismiss: props.dismiss ?? action?.dismiss ?? true,
        reason: "action",
        event,
      });
    },
  }),
);
</script>

<template>
  <component :is="tag" v-el v-bind="bindings">
    <slot :pending="button.pending.value" :error="button.error.value">{{ scope.toast().action?.label }}</slot>
  </component>
</template>
