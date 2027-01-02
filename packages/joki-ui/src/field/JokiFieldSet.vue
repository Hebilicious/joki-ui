<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, shallowRef, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import { FIELD_DESCRIBED, FIELD_SET, IN_FIELD_LEGEND } from "./field-context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly disabled?: boolean | undefined;
  }>(),
  { as: "fieldset", disabled: false },
);

const attrs = useAttrs();
const parentSet = inject(FIELD_SET, null);
const inParentLegend = inject(IN_FIELD_LEGEND, false);
const element = useTemplateRef<HTMLElement>("fieldset");
const domDisabled = shallowRef(false);
const legends = shallowRef<readonly string[]>([]);
const descriptions = shallowRef<readonly string[]>([]);

const isDisabled = computed(
  () => props.disabled || (!inParentLegend && (parentSet?.disabled() ?? false)) || domDisabled.value,
);
const dataAttrs = computed(() => ({ "data-disabled": isDisabled.value ? ("" as const) : undefined }));
const labelledBy = computed(() => (legends.value.length > 0 ? legends.value.join(" ") : undefined));
const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ownTokens = own.split(/\s+/).filter((token) => token.length > 0 && !descriptions.value.includes(token));
  const merged = [...ownTokens, ...descriptions.value];
  return merged.length > 0 ? merged.join(" ") : undefined;
});

const bindings = computed(() => {
  const base: Record<string, unknown> = {
    ...dataAttrs.value,
    disabled: isTag(props.as, "fieldset") ? (props.disabled || undefined) : undefined,
    "aria-labelledby": labelledBy.value,
    "aria-describedby": describedBy.value,
  };
  const merged: Record<string, unknown> = { ...base, ...attrs };
  if (describedBy.value !== undefined) merged["aria-describedby"] = describedBy.value;
  if (isTag(props.as, "fieldset") && props.disabled) merged.disabled = true;
  if (isDisabled.value) merged["data-disabled"] = "";
  return merged;
});

function register(list: typeof legends, id: string): () => void {
  list.value = [...list.value, id];
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    const index = list.value.indexOf(id);
    if (index !== -1) list.value = list.value.filter((_, at) => at !== index);
  };
}

provideFamily(FIELD_SET, {
  disabled: () => isDisabled.value,
  dataAttrs: () => dataAttrs.value,
  registerLegend: (id) => register(legends, id),
});
provideFamily(FIELD_DESCRIBED, {
  dataAttrs: () => dataAttrs.value,
  registerDescription: (id) => register(descriptions, id),
});

let stopWatching: (() => void) | undefined;
onMounted(() => {
  if (element.value !== null) {
    stopWatching = watchFieldsetDisabled(element.value, (disabled) => {
      domDisabled.value = disabled;
    });
  }
});
onBeforeUnmount(() => {
  stopWatching?.();
});
</script>

<template>
  <component :is="props.as" ref="fieldset" v-bind="bindings">
    <slot :disabled="isDisabled" />
  </component>
</template>
