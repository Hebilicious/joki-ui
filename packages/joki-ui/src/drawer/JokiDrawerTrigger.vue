<script setup lang="ts">
import { useTemplateRef } from "vue";
import JokiDialogTrigger from "../dialog/JokiDialogTrigger.vue";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const drawer = useFamily(DRAWER, "JokiDrawerTrigger", "JokiDrawer");
const trigger = useTemplateRef("trigger");

defineExpose({ focus: () => trigger.value?.focus() });
</script>

<template>
  <JokiDialogTrigger ref="trigger" :as="props.as" :data-side="drawer.side()">
    <slot :open="drawer.open.value" />
  </JokiDialogTrigger>
</template>
