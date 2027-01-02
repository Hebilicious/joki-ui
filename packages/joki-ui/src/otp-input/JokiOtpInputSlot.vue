<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { OTP_INPUT, type OtpInputSlotState } from "./otp-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: OtpInputSlotState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly index: number;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const slotEl = useTemplateRef<HTMLElement>("slot");
const family = useFamily(OTP_INPUT, "JokiOtpInputSlot", "JokiOtpInput");

watch(
  slotEl,
  (el, _prev, onCleanup) => {
    if (el === null) return;
    onCleanup(family.registerSlot(el, () => props.index));
  },
  { flush: "sync" },
);

const state = computed(() => family.slotState(props.index));

const slotProps = computed(() =>
  mergeProps(
    {
      "aria-hidden": "true",
      "data-state": state.value.active ? "active" : "idle",
      "data-filled": state.value.filled ? "" : undefined,
      "data-fake-caret": state.value.hasFakeCaret ? "" : undefined,
      "data-masked": state.value.masked ? "" : undefined,
      "data-disabled": state.value.disabled ? "" : undefined,
      "data-readonly": state.value.readonly ? "" : undefined,
      style: { "--joki-otp-input-index": String(props.index) },
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="slot" v-bind="slotProps">
    <slot
      :char="state.char"
      :displayChar="state.displayChar"
      :index="state.index"
      :active="state.active"
      :filled="state.filled"
      :hasFakeCaret="state.hasFakeCaret"
      :focused="state.focused"
      :disabled="state.disabled"
      :readonly="state.readonly"
    >
      {{ state.displayChar ?? "" }}
    </slot>
  </component>
</template>
