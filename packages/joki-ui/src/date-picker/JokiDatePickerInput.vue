<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { DATE_PICKER } from "./date-picker-context.js";
import type { DatePickerSlotIndex } from "./date-picker-draft-machine.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly end?: boolean | undefined;
  }>(),
  { end: false },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerInput", "JokiDatePicker");
const field = useFieldControl();
const element = useTemplateRef<HTMLInputElement>("input");

const slotIndex = computed<DatePickerSlotIndex>(() => (props.end ? 1 : 0));

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const bindings = computed(() => {
  const index = slotIndex.value;
  const base = picker.inputAttrs(index);
  const baseKeydown = base.onKeydown;
  const ownDescribed = [picker.activeHintId.value, asString(attrs["aria-describedby"])]
    .filter((token): token is string => token !== undefined)
    .join(" ");

  const wrappedBase: Record<string, unknown> = {
    ...base,
    "aria-describedby": ownDescribed.length > 0 ? ownDescribed : undefined,
    onKeydown: (event: KeyboardEvent) => {
      callEventHandler(attrs.onKeydown, event);
      if (typeof baseKeydown === "function") {
        (baseKeydown as (event: KeyboardEvent) => void)(event);
      }
    },
  };

  const passthrough = omitAttrs(attrs, ["onKeydown"]);

  if (field === null || props.end) {
    const merged = mergeProps(wrappedBase, passthrough);
    if (ownDescribed.length > 0) merged["aria-describedby"] = ownDescribed;
    return merged;
  }

  const {
    disabled: _fieldDisabledProp,
    name: _fieldName,
    id: fieldId,
    "aria-invalid": fieldAriaInvalid,
    "data-invalid": fieldDataInvalid,
    "data-disabled": fieldDisabled,
    "data-required": fieldRequired,
    ...restField
  } = field.attrs({
    id: asString(attrs.id),
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: ownDescribed.length > 0 ? ownDescribed : undefined,
  });

  const merged = mergeProps(restField, wrappedBase, passthrough);
  merged.id = asString(attrs.id) ?? fieldId;
  if (fieldDisabled !== undefined) merged["data-disabled"] = fieldDisabled;
  if (fieldRequired !== undefined) merged["data-required"] = fieldRequired;
  if (restField["aria-describedby"] !== undefined) {
    merged["aria-describedby"] = restField["aria-describedby"];
  }
  const invalid = base["aria-invalid"] === "true" || fieldAriaInvalid === "true";
  merged["aria-invalid"] = invalid ? "true" : asString(attrs["aria-invalid"]);
  merged["data-invalid"] =
    invalid || fieldDataInvalid !== undefined ? "" : merged["data-invalid"];
  return merged;
});

onMounted(() => {
  picker.registerInput(slotIndex.value, element.value);
  if (!props.end) {
    field?.register(element.value);
  }
});

onBeforeUnmount(() => {
  picker.registerInput(slotIndex.value, null);
  if (!props.end) {
    field?.register(null);
  }
});

defineExpose({ focus: () => element.value?.focus() });
</script>

<template>
  <input ref="input" v-bind="bindings" />
</template>
