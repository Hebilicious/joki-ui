<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import { JokiInput, JokiInputClear, JokiInputGroup } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly initialControlled?: string;
    readonly initialDefault?: string | undefined;
  }>(),
  {
    initialControlled: "a",
    initialDefault: "b",
  },
);

const controlledWithDefault = shallowRef(props.initialControlled);
const dynamicDefault = shallowRef<string | undefined>(props.initialDefault);
const trimmed = shallowRef("");
const lateDefault = shallowRef<string | undefined>(undefined);
const resetHandled = shallowRef("Ada");
const uppercased = shallowRef("");

const lateRef = useTemplateRef<{ getValue: () => string; clear: () => boolean }>("lateInput");
const lateReadValue = shallowRef("");

function readLate(): void {
  lateReadValue.value = lateRef.value?.getValue() ?? "";
}

function clearLate(): void {
  lateRef.value?.clear();
}
</script>

<template>
  <div>
    <form data-testid="default-combo-form" @submit.prevent>
      <JokiInput
        v-model="controlledWithDefault"
        :default-value="dynamicDefault"
        aria-label="Controlled with default"
      />
      <button type="button" @click="dynamicDefault = 'c'">Change default</button>
      <button type="reset">Reset combo</button>
      <output data-testid="combo-model">{{ controlledWithDefault }}</output>
    </form>

    <div>
      <JokiInputGroup data-testid="trimmed-group">
        <JokiInput v-model.trim="trimmed" aria-label="Trimmed name" />
        <JokiInputClear aria-label="Clear trimmed">×</JokiInputClear>
      </JokiInputGroup>
      <output data-testid="trimmed-model">{{ trimmed }}</output>
    </div>

    <div>
      <JokiInputGroup data-testid="late-group">
        <JokiInput ref="lateInput" :default-value="lateDefault" aria-label="Late default" />
        <JokiInputClear aria-label="Clear late">×</JokiInputClear>
      </JokiInputGroup>
      <button type="button" @click="lateDefault = 'abc'">Load late default</button>
      <button type="button" @click="readLate">Read late</button>
      <button type="button" @click="clearLate">Clear late imperative</button>
      <output data-testid="late-read">{{ lateReadValue }}</output>
    </div>

    <form data-testid="reset-handler-form" @submit.prevent @reset="resetHandled = ''">
      <JokiInput v-model="resetHandled" aria-label="Reset handled" />
      <button type="reset">Trigger reset handler</button>
      <output data-testid="reset-handled-model">{{ resetHandled }}</output>
    </form>

    <div>
      <JokiInput
        :model-value="uppercased"
        aria-label="Uppercased"
        @update:model-value="(value) => (uppercased = value.toUpperCase())"
      />
      <button type="button" @click="uppercased = 'DRAFT'">Load external draft</button>
      <output data-testid="uppercased-model">{{ uppercased }}</output>
    </div>

    <div>
      <JokiInput model-value="12" aria-label="Locked digits" />
    </div>
  </div>
</template>
