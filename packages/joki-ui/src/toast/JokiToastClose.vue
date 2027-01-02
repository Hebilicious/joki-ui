<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TOAST_ITEM, TOAST_REGION } from "./toast-context.js";
import { useToastButton } from "./use-joki-toast.js";

defineSlots<{ default?(props: { readonly pending: boolean; readonly error: unknown }): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    readonly onAction?: ((event?: Event) => unknown) | undefined;
  }>(),
  {
    as: "button",
    onAction: undefined,
  },
);

const region = useFamily(TOAST_REGION, "JokiToastClose", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToastClose", "JokiToastRegion");
const button = useToastButton(region, () => scope.toast().id);

function onClick(event: MouseEvent): void {
  if (!scope.toast().dismissible) return;
  button.run(props.onAction, {
    dismiss: true,
    reason: "close-press",
    event,
  });
}

const listeners = { onClick };
</script>

<template>
  <component
    :is="props.as"
    :type="props.as === 'button' ? 'button' : undefined"
    :data-pending="button.pending.value ? '' : undefined"
    :aria-busy="button.pending.value ? 'true' : undefined"
    :aria-disabled="button.pending.value ? 'true' : undefined"
    v-bind="listeners"
  >
    <slot :pending="button.pending.value" :error="button.error.value" />
  </component>
</template>
