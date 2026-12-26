<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldLabel,
  JokiOtpInput,
  JokiOtpInputGroup,
  JokiOtpInputSeparator,
  JokiOtpInputSlot,
  type OtpInputCompleteDetails,
  type OtpInputValueChangeDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: string | undefined;
    readonly length?: number;
    readonly mask?: boolean | string;
  }>(),
  {
    defaultValue: "12",
    length: 6,
    mask: false,
  },
);

const lastChange = shallowRef("");
const completeCount = shallowRef(0);

function handleValueChange(value: string, details: OtpInputValueChangeDetails): void {
  lastChange.value = `${value}:${details.reason}`;
}

function handleComplete(_value: string, _details: OtpInputCompleteDetails): void {
  completeCount.value += 1;
}
</script>

<template>
  <JokiField name="code">
    <JokiFieldLabel>Verification code</JokiFieldLabel>
    <JokiOtpInput
      data-testid="ssr-root"
      :default-value="props.defaultValue"
      :length="props.length"
      :mask="props.mask"
      @value-change="handleValueChange"
      @complete="handleComplete"
    >
      <JokiOtpInputGroup data-testid="ssr-group">
        <JokiOtpInputSlot :index="0" data-testid="ssr-slot" />
        <JokiOtpInputSlot :index="1" data-testid="ssr-slot" />
        <JokiOtpInputSlot :index="2" data-testid="ssr-slot" />
      </JokiOtpInputGroup>
      <JokiOtpInputSeparator>-</JokiOtpInputSeparator>
      <JokiOtpInputGroup>
        <JokiOtpInputSlot :index="3" data-testid="ssr-slot" />
        <JokiOtpInputSlot :index="4" data-testid="ssr-slot" />
        <JokiOtpInputSlot :index="5" data-testid="ssr-slot" />
      </JokiOtpInputGroup>
    </JokiOtpInput>
    <JokiFieldDescription>Enter the 6-digit code.</JokiFieldDescription>
  </JokiField>
  <output data-testid="ssr-last-change">{{ lastChange }}</output>
  <output data-testid="ssr-complete-count">{{ completeCount }}</output>
</template>
