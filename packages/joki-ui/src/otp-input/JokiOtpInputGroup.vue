<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { OTP_INPUT, type OtpInputState } from "./otp-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: OtpInputState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const family = useFamily(OTP_INPUT, "JokiOtpInputGroup", "JokiOtpInput");

const groupProps = computed(() =>
  mergeProps(
    {
      "aria-hidden": "true",
      ...family.stateAttrs(),
    },
    attrs,
  ),
);

const state = computed(() => family.state());
</script>

<template>
  <component :is="props.as" v-bind="groupProps">
    <slot
      :value="state.value"
      :slots="state.slots"
      :focused="state.focused"
      :complete="state.complete"
      :disabled="state.disabled"
      :readonly="state.readonly"
      :required="state.required"
    />
  </component>
</template>
