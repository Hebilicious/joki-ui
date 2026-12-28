<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { TOAST_ITEM, TOAST_REGION } from "./toast-context.js";
import { useToastButton } from "./use-joki-toast.js";

defineSlots<{ default?(props: { readonly pending: boolean; readonly error: unknown }): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly as?: string | undefined;
    readonly onAction?: ((event?: Event) => unknown) | undefined;
    readonly dismiss?: boolean | undefined;
  }>(),
  {
    as: undefined,
    onAction: undefined,
    dismiss: undefined,
  },
);

const region = useFamily(TOAST_REGION, "JokiToastAction", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToastAction", "JokiToastRegion");
const button = useToastButton(region, () => scope.toast().id);

const href = computed(() => scope.toast().action?.href);
const tag = computed(() => props.as ?? (href.value ? "a" : "button"));

function onClick(event: MouseEvent): void {
  const action = scope.toast().action;
  button.run(props.onAction ?? action?.onAction, {
    dismiss: props.dismiss ?? action?.dismiss ?? true,
    reason: "action",
    event,
  });
}

const listeners = { onClick };
</script>

<template>
  <component
    :is="tag"
    :type="tag === 'button' ? 'button' : undefined"
    :href="href"
    :data-pending="button.pending.value ? '' : undefined"
    :aria-busy="button.pending.value ? 'true' : undefined"
    :aria-disabled="button.pending.value ? 'true' : undefined"
    v-bind="listeners"
  >
    <slot :pending="button.pending.value" :error="button.error.value">{{ scope.toast().action?.label }}</slot>
  </component>
</template>
