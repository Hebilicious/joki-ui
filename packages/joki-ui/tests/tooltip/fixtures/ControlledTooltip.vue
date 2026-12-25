<script setup lang="ts">
import {
  JokiTooltip,
  JokiTooltipContent,
  JokiTooltipTrigger,
  type HoverWarmGroup,
} from "../../../src/index.js";

const open = defineModel<boolean>("open", { default: false });

const props = withDefaults(
  defineProps<{
    readonly text?: string;
    readonly openDelay?: number;
    readonly closeDelay?: number;
    readonly focusDelay?: number;
    readonly disabled?: boolean;
    readonly closeOnPress?: boolean;
    readonly warmGroup?: HoverWarmGroup | null | undefined;
  }>(),
  {
    text: "Copy code",
    openDelay: 0,
    closeDelay: 0,
    focusDelay: 0,
    disabled: false,
    closeOnPress: true,
    warmGroup: null,
  },
);

const emit = defineEmits<{ press: [] }>();
</script>

<template>
  <div style="padding: 120px">
    <button type="button">Elsewhere</button>
    <JokiTooltip
      v-model:open="open"
      type="description"
      :open-delay="props.openDelay"
      :close-delay="props.closeDelay"
      :focus-delay="props.focusDelay"
      :disabled="props.disabled"
      :close-on-press="props.closeOnPress"
      :warm-group="props.warmGroup"
    >
      <JokiTooltipTrigger @click="emit('press')">Copy</JokiTooltipTrigger>
      <JokiTooltipContent style="padding: 6px 10px">{{ props.text }}</JokiTooltipContent>
    </JokiTooltip>
  </div>
</template>
