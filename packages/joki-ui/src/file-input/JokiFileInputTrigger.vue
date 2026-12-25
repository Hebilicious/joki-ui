<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { FILE_INPUT } from "./file-input-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputTrigger", "JokiFileInput");
const field = useFieldControl();
const element = useTemplateRef<HTMLElement>("trigger");

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const bindings = computed(() => {
  const isButton = props.as === "button";
  const isDisabled = fileInput.disabled();
  const base: Record<string, unknown> = {
    type: isButton ? "button" : undefined,
    disabled: isButton && isDisabled ? "" : undefined,
    ...fileInput.formAttrs(),
    "data-dragging": fileInput.dragging() ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      fileInput.open();
    },
  };
  if (field === null) return mergeProps(base, attrs);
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
  const merged = mergeProps(restField, base, attrs);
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
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot
      :value="fileInput.value()"
      :disabled="fileInput.disabled()"
      :required="fileInput.required()"
      :dragging="fileInput.dragging()"
    />
  </component>
</template>
