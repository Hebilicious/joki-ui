<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { OTP_INPUT } from "./otp-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const family = useFamily(OTP_INPUT, "JokiOtpInputSeparator", "JokiOtpInput");

const separatorProps = computed(() =>
  mergeProps(
    {
      "aria-hidden": "true",
      "data-disabled": family.disabled() ? "" : undefined,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="separatorProps">
    <slot />
  </component>
</template>
