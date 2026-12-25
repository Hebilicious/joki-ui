<script setup lang="ts">
import { shallowRef } from "vue";
import { JokiRadio, JokiRadioGroup, JokiRadioIndicator } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly initial?: string | null | undefined;
    readonly defaultValue?: string | null | undefined;
    readonly controlled?: boolean;
    readonly cancel?: boolean;
    readonly disabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | null | undefined;
    readonly loop?: boolean;
    readonly keepMounted?: boolean;
    readonly as?: string;
    readonly proValue?: string;
  }>(),
  {
    initial: undefined,
    defaultValue: undefined,
    controlled: true,
    cancel: false,
    disabled: false,
    fieldsetDisabled: false,
    readonly: false,
    required: false,
    name: "plan",
    loop: true,
    keepMounted: false,
    as: "button",
    proValue: "pro",
  },
);

const emit = defineEmits<{ change: [value: string | null]; submit: [plan: string | null] }>();

const plan = shallowRef<string | null>(props.initial ?? null);
const submitted = shallowRef<string>("");

function onUpdate(next: string | null): void {
  emit("change", next);
  if (!props.cancel) plan.value = next;
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const value = props.name ? new FormData(form).get(props.name) : null;
  const str = typeof value === "string" ? value : null;
  submitted.value = str ?? "";
  emit("submit", str);
}
</script>

<template>
  <div>
    <button type="button">Before</button>
    <form @submit="onSubmit">
      <fieldset :disabled="props.fieldsetDisabled">
        <JokiRadioGroup
          :model-value="props.controlled ? plan : undefined"
          :default-value="props.defaultValue"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :required="props.required"
          :name="props.name ?? undefined"
          :loop="props.loop"
          aria-label="Plan"
          @update:model-value="onUpdate"
        >
          <label>
            <JokiRadio value="free" :as="props.as">
              <JokiRadioIndicator :keep-mounted="props.keepMounted" class="indicator" />
            </JokiRadio>
            Free
          </label>
          <label>
            <JokiRadio :value="props.proValue" :as="props.as">
              <JokiRadioIndicator :keep-mounted="props.keepMounted" class="indicator" />
            </JokiRadio>
            Pro
          </label>
          <label>
            <JokiRadio value="team" :as="props.as" disabled>
              <JokiRadioIndicator :keep-mounted="props.keepMounted" class="indicator" />
            </JokiRadio>
            Team
          </label>
          <label>
            <JokiRadio value="enterprise" :as="props.as">
              <JokiRadioIndicator :keep-mounted="props.keepMounted" class="indicator" />
            </JokiRadio>
            Enterprise
          </label>
        </JokiRadioGroup>
      </fieldset>
      <button type="submit">Submit</button>
      <button type="reset">Reset</button>
    </form>
    <button type="button">After</button>
    <output data-testid="value">{{ plan ?? "" }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
  </div>
</template>
