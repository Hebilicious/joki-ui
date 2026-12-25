<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiNumberInput,
  JokiNumberInputDecrement,
  JokiNumberInputIncrement,
  JokiNumberInputInput,
  type NumberInputChangeDetails,
  type NumberInputCommitDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly initialQty?: number | null;
    readonly cancelQty?: boolean;
    readonly disableInc?: boolean;
    readonly requireNeeded?: boolean;
    readonly readonlyMode?: boolean;
    readonly wheelEnabled?: boolean;
  }>(),
  {
    initialQty: 1,
    cancelQty: false,
    disableInc: false,
    requireNeeded: false,
    readonlyMode: false,
    wheelEnabled: false,
  },
);

const qty = shallowRef<number | null>(props.initialQty);
const fieldsetDisabled = shallowRef(false);
const incDisabled = shallowRef(props.disableInc);
const submitted = shallowRef("");
const submitCount = shallowRef(0);
const commits = shallowRef<string[]>([]);

function onQtyChange(_value: number | null, details: NumberInputChangeDetails): void {
  if (props.cancelQty) details.cancel();
}

function onQtyCommit(value: number | null, details: NumberInputCommitDetails): void {
  commits.value = [...commits.value, `${value}:${details.reason}`];
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitCount.value += 1;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}
</script>

<template>
  <form @submit="onSubmit">
    <button type="button">Before</button>

    <JokiNumberInput
      v-model="qty"
      name="quantity"
      :min="1"
      :max="99"
      :step="1"
      :large-step="10"
      :small-step="0.5"
      :wheel="props.wheelEnabled"
      @value-change="onQtyChange"
      @value-commit="onQtyCommit"
    >
      <JokiNumberInputDecrement aria-label="Decrease quantity">-</JokiNumberInputDecrement>
      <JokiNumberInputInput aria-label="Quantity" />
      <JokiNumberInputIncrement :disabled="incDisabled" aria-label="Increase quantity">+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiNumberInput
      name="amount"
      :default-value="1234.5"
      :min="0"
      :max="10000"
      :step="0.01"
      locale="en-US"
      :format="{ style: 'currency', currency: 'USD' }"
    >
      <JokiNumberInputDecrement aria-label="Decrease amount">-</JokiNumberInputDecrement>
      <JokiNumberInputInput aria-label="Amount" />
      <JokiNumberInputIncrement aria-label="Increase amount">+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiNumberInput
      name="euro"
      :default-value="1234.5"
      :min="-10000"
      :max="10000"
      :step="0.01"
      locale="de-DE"
      :format="{ style: 'currency', currency: 'EUR' }"
    >
      <JokiNumberInputDecrement aria-label="Decrease euro">-</JokiNumberInputDecrement>
      <JokiNumberInputInput aria-label="Euro" />
      <JokiNumberInputIncrement aria-label="Increase euro">+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiNumberInput
      name="rate"
      :default-value="0.25"
      :min="0"
      :max="1"
      locale="en-US"
      :format="{ style: 'percent' }"
    >
      <JokiNumberInputInput aria-label="Rate" />
    </JokiNumberInput>

    <JokiNumberInput name="unbounded" :default-value="5">
      <JokiNumberInputInput aria-label="Unbounded" />
    </JokiNumberInput>

    <JokiNumberInput name="locked" :default-value="7" :min="0" :max="10" disabled>
      <JokiNumberInputDecrement aria-label="Decrease locked">-</JokiNumberInputDecrement>
      <JokiNumberInputInput aria-label="Locked" />
      <JokiNumberInputIncrement aria-label="Increase locked">+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiNumberInput
      name="readonly-num"
      :default-value="5"
      :min="0"
      :max="10"
      :readonly="props.readonlyMode"
    >
      <JokiNumberInputDecrement aria-label="Decrease readonly">-</JokiNumberInputDecrement>
      <JokiNumberInputInput aria-label="Read-only" />
      <JokiNumberInputIncrement aria-label="Increase readonly">+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiNumberInput name="required-num" :default-value="null" :required="props.requireNeeded">
      <JokiNumberInputInput aria-label="Required" />
    </JokiNumberInput>

    <fieldset :disabled="fieldsetDisabled">
      <JokiNumberInput name="group-num" :default-value="4" :min="0" :max="10">
        <JokiNumberInputDecrement aria-label="Decrease grouped">-</JokiNumberInputDecrement>
        <JokiNumberInputInput aria-label="Grouped" />
        <JokiNumberInputIncrement aria-label="Increase grouped">+</JokiNumberInputIncrement>
      </JokiNumberInput>
    </fieldset>

    <button type="button" @click="fieldsetDisabled = !fieldsetDisabled">Toggle fieldset</button>
    <button type="button" @click="incDisabled = !incDisabled">Toggle inc disabled</button>
    <button type="submit">Save</button>
    <button type="reset">Reset</button>
  </form>

  <output data-testid="qty-model">{{ String(qty) }}</output>
  <output data-testid="commits">{{ commits.join(",") }}</output>
  <output data-testid="submit-count">{{ submitCount }}</output>
  <output data-testid="submitted">{{ submitted }}</output>
</template>
