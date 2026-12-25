<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { INPUT_GROUP } from "./input-context.js";
import { useJokiInputGroup } from "./use-joki-input-group.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const group = useJokiInputGroup({ root });
provideFamily(INPUT_GROUP, group.context);

const rootProps = computed(() => mergeProps(group.root.value, attrs));

defineExpose({
  focus: () => group.focus(),
  clear: () => group.clear(),
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="rootProps">
    <slot
      :filled="group.filled.value"
      :disabled="group.disabled.value"
      :readonly="group.readonly.value"
      :clear="group.clear"
    />
  </component>
</template>
