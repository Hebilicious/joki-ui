<script setup lang="ts">
import { computed, inject, onBeforeUnmount, useAttrs, useId, useTemplateRef, watch } from "vue";
import { FIELD, type ValidityKey } from "./field-context.js";
import { registerElementId } from "./field-dom.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      message: string;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    /** `true` always shows the error, `false` hides it, a ValidityState key matches that error, and omitted shows on any invalid state. */
    readonly match?: boolean | ValidityKey | undefined;
  }>(),
  { as: "div", match: undefined },
);

const attrs = useAttrs();
const field = inject(FIELD, null);
const fallbackId = `joki-field-error-${useId()}`;
const element = useTemplateRef<HTMLElement>("error");

const id = computed(() => {
  if (typeof attrs.id === "string" && attrs.id.length > 0) return attrs.id;
  return field !== null ? fallbackId : undefined;
});
const shown = computed(() => (field !== null ? field.isErrorShown(props.match) : props.match === true));
const message = computed(() => field?.validityMessage() ?? "");
const dataAttrs = computed(() => field?.dataAttrs() ?? {});

if (field !== null) {
  const unregisterEntry = field.registerErrorEntry(() => props.match);
  let unregisterId: (() => void) | undefined;

  watch(
    [shown, element],
    ([isShown, el]) => {
      unregisterId?.();
      unregisterId = undefined;
      if (isShown && el !== null) {
        unregisterId = registerElementId(el, (registeredId) => field.registerId("errors", registeredId));
      }
    },
    { immediate: true, flush: "post" },
  );

  onBeforeUnmount(() => {
    unregisterId?.();
    unregisterEntry();
  });
}
</script>

<template>
  <component :is="props.as" v-if="shown" ref="error" :id="id" v-bind="dataAttrs">
    <slot :message="message">{{ message }}</slot>
  </component>
</template>
