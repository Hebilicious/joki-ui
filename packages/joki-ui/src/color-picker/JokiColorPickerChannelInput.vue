<script setup lang="ts">
import { computed, mergeProps, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import type { ColorChannel } from "./color-picker-channels.js";
import { COLOR_PICKER, definedAttrs } from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly channel?: ColorChannel | undefined;
  }>(),
  {
    channel: undefined,
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerChannelInput", "JokiColorPicker");
const input = useTemplateRef<HTMLInputElement>("input");
const initialValue = picker.channelInputValue(props.channel);

function syncUnfocused(): void {
  const el = input.value;
  if (el === null || el.ownerDocument.activeElement === el) return;
  const next = picker.channelInputValue(props.channel);
  if (el.value !== next) el.value = next;
}

onMounted(syncUnfocused);

watch(() => picker.channelInputValue(props.channel), syncUnfocused, { flush: "sync" });

const bindings = computed(() =>
  mergeProps({ "^value": initialValue }, picker.channelInputAttrs(props.channel), definedAttrs(attrs)),
);
</script>

<template>
  <input ref="input" v-bind="bindings" />
</template>
