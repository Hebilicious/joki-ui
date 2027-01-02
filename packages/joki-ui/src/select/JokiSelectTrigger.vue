<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { SELECT } from "./select-context.js";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const select = useFamily(SELECT, "JokiSelectTrigger", "JokiSelect");
const field = useFieldControl();
const [element, vEl] = usePolymorphicElement();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const bindings = computed(() => {
  const { onClick, onKeydown, ...restTrigger } = select.trigger;
  const base = buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: restTrigger["aria-disabled"] === "true",
    focusableWhenDisabled: true,
    keyboardActivation: false,
    attrs,
    extra: restTrigger,
    onPress: onClick,
    onKeydown,
  });
  if (field === null) return base;
  const {
    disabled: _disabled,
    name: _name,
    id: _id,
    "data-disabled": fieldDisabled,
    ...restField
  } = field.attrs({
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, base);
  if (fieldDisabled !== undefined) merged["data-disabled"] = fieldDisabled;
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

if (field !== null) {
  onMounted(() => {
    field.register(element.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
}

defineExpose({ focus: () => (element.value ?? select.elements.trigger())?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :open="select.isOpen()" />
  </component>
</template>
