<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiPasswordInput,
  JokiPasswordInputControl,
  JokiPasswordInputToggle,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly defaultVisible?: boolean;
    readonly invalid?: boolean;
    readonly initialModel?: string | undefined;
    readonly defaultValue?: string | undefined;
  }>(),
  {
    defaultVisible: false,
    invalid: false,
    initialModel: undefined,
    defaultValue: undefined,
  },
);

const model = shallowRef(props.initialModel ?? "");
</script>

<template>
  <JokiField name="password" :invalid="props.invalid || undefined">
    <JokiFieldLabel>Password</JokiFieldLabel>
    <JokiPasswordInput
      data-testid="ssr-root"
      :model-value="props.initialModel !== undefined ? model : undefined"
      :default-value="props.defaultValue"
      :default-visible="props.defaultVisible"
      required
      @update:model-value="(next) => (model = next)"
    >
      <JokiPasswordInputControl data-testid="ssr-control" />
      <JokiPasswordInputToggle data-testid="ssr-toggle" aria-label="Show password">
        Toggle
      </JokiPasswordInputToggle>
    </JokiPasswordInput>
    <JokiFieldDescription>At least 8 characters.</JokiFieldDescription>
    <JokiFieldError :match="props.invalid">Weak password.</JokiFieldError>
  </JokiField>
  <output data-testid="ssr-model">{{ model }}</output>
</template>
