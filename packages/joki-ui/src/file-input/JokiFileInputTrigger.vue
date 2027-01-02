<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import { FILE_INPUT } from "./file-input-context.js";

defineSlots<{
  default?: (props: {
      value: readonly File[];
      disabled: boolean;
      required: boolean;
      dragging: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputTrigger", "JokiFileInput");
const field = useFieldControl();
const [element, vEl] = usePolymorphicElement();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const bindings = computed(() => {
  const isDisabled = fileInput.disabled();
  const base = buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: isDisabled,
    attrs,
    extra: {
      ...fileInput.formAttrs(),
      "data-dragging": fileInput.dragging() ? "" : undefined,
    },
    onPress: () => {
      fileInput.open();
    },
  });
  if (field === null) return base;
  const {
    name: _name,
    disabled: _fieldDisabledProp,
    "data-disabled": fieldDisabled,
    ...restField
  } = field.attrs({
    id: asString(attrs.id),
    disabled: isDisabled ? true : undefined,
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, base);
  if (fieldDisabled !== undefined) merged["data-disabled"] = fieldDisabled;
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

onMounted(() => {
  fileInput.registerTrigger(element.value);
  field?.register(element.value);
});

onBeforeUnmount(() => {
  fileInput.registerTrigger(null);
  field?.register(null);
});

defineExpose({
  focus: () => element.value?.focus(),
});
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot
      :value="fileInput.value()"
      :disabled="fileInput.disabled()"
      :required="fileInput.required()"
      :dragging="fileInput.dragging()"
    />
  </component>
</template>
