<script setup lang="ts">
import { shallowRef, useTemplateRef, watch } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldLabel,
  JokiListbox,
  JokiListboxGroup,
  JokiListboxGroupLabel,
  JokiListboxOption,
  JokiListboxOptionIndicator,
  type ListboxActivation,
  type ListboxOrientation,
  type ListboxValue,
  type ListboxValueChangeDetails,
} from "../../../src/index.js";
import { DEFAULT_TOPPINGS, type ToppingItem } from "./toppings.ts";

const props = withDefaults(
  defineProps<{
    readonly items?: readonly ToppingItem[] | undefined;
    readonly controlled?: boolean | undefined;
    readonly initial?: ListboxValue | undefined;
    readonly defaultValue?: ListboxValue | undefined;
    readonly multiple?: boolean | undefined;
    readonly activation?: ListboxActivation | undefined;
    readonly deselectable?: boolean | undefined;
    readonly orientation?: ListboxOrientation | undefined;
    readonly loop?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly fieldsetDisabled?: boolean | undefined;
    readonly grouped?: boolean | undefined;
    readonly cancel?: boolean | undefined;
    readonly keepMounted?: boolean | undefined;
    readonly name?: string | null | undefined;
    readonly withField?: boolean | undefined;
  }>(),
  {
    items: () => DEFAULT_TOPPINGS,
    controlled: true,
    initial: undefined,
    defaultValue: undefined,
    multiple: false,
    activation: undefined,
    deselectable: false,
    orientation: "vertical",
    loop: true,
    disabled: false,
    readonly: false,
    required: false,
    fieldsetDisabled: false,
    grouped: false,
    cancel: false,
    keepMounted: false,
    name: "toppings",
    withField: false,
  },
);

const emit = defineEmits<{
  change: [value: ListboxValue, reason: string];
  submit: [entries: string];
}>();

const model = shallowRef<ListboxValue>(props.initial ?? (props.multiple ? [] : null));
watch(
  () => props.initial,
  (next) => {
    if (next !== undefined) model.value = next;
  },
);

const lastReason = shallowRef("");
const listboxRef = useTemplateRef<{ focus: () => void; clear: () => boolean; selectAll: () => boolean }>("listboxRef");

function onValueChange(next: ListboxValue, details: ListboxValueChangeDetails): void {
  lastReason.value = details.reason;
  if (props.cancel) details.cancel();
  emit("change", next, details.reason);
}

function onUpdate(next: ListboxValue): void {
  if (props.controlled) model.value = next;
}

function onSubmit(event: Event): void {
  event.preventDefault();
  const data = new FormData(event.currentTarget as HTMLFormElement);
  const params = new URLSearchParams();
  for (const [key, val] of data.entries()) {
    if (typeof val === "string") params.append(key, val);
  }
  emit("submit", params.toString());
}

const groups = () => {
  const map = new Map<string, ToppingItem[]>();
  for (const item of props.items) {
    const key = item.group ?? "Options";
    const list = map.get(key);
    if (list === undefined) map.set(key, [item]);
    else list.push(item);
  }
  return [...map.entries()];
};
</script>

<template>
  <form @submit="onSubmit">
    <button type="button">Before</button>
    <fieldset :disabled="props.fieldsetDisabled">
      <component
        :is="props.withField ? JokiField : 'div'"
        :name="props.withField ? (props.name ?? undefined) : undefined"
        :disabled="props.withField ? props.disabled : undefined"
      >
        <JokiFieldLabel v-if="props.withField">Toppings</JokiFieldLabel>
        <JokiListbox
          ref="listboxRef"
          :aria-label="props.withField ? undefined : 'Toppings'"
          :model-value="props.controlled ? model : undefined"
          :default-value="props.defaultValue"
          :multiple="props.multiple"
          :activation="props.activation"
          :deselectable="props.deselectable"
          :orientation="props.orientation"
          :loop="props.loop"
          :disabled="props.withField ? undefined : props.disabled"
          :readonly="props.readonly"
          :required="props.required"
          :name="props.withField ? undefined : (props.name ?? undefined)"
          @update:model-value="onUpdate"
          @value-change="onValueChange"
        >
          <template v-if="props.grouped">
            <JokiListboxGroup v-for="[groupName, groupItems] in groups()" :key="groupName">
              <JokiListboxGroupLabel>{{ groupName }}</JokiListboxGroupLabel>
              <JokiListboxOption
                v-for="item in groupItems"
                :key="item.value"
                :value="item.value"
                :disabled="item.disabled"
              >
                <JokiListboxOptionIndicator :keep-mounted="props.keepMounted" class="indicator">
                  ✓
                </JokiListboxOptionIndicator>
                {{ item.label }}
              </JokiListboxOption>
            </JokiListboxGroup>
          </template>
          <template v-else>
            <JokiListboxOption
              v-for="item in props.items"
              :key="item.value"
              :value="item.value"
              :disabled="item.disabled"
            >
              <JokiListboxOptionIndicator :keep-mounted="props.keepMounted" class="indicator">
                ✓
              </JokiListboxOptionIndicator>
              {{ item.label }}
            </JokiListboxOption>
          </template>
        </JokiListbox>
        <JokiFieldDescription v-if="props.withField">Choose your pizza toppings</JokiFieldDescription>
      </component>
    </fieldset>
    <output data-testid="reason">{{ lastReason }}</output>
    <button type="button" @click="listboxRef?.selectAll()">Select all</button>
    <button type="button" @click="listboxRef?.clear()">Clear</button>
    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
  </form>
</template>
