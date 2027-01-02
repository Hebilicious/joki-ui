<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { PASSWORD_INPUT, type PasswordInputState } from "./password-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: PasswordInputState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const family = useFamily(PASSWORD_INPUT, "JokiPasswordInputToggle", "JokiPasswordInput");
const element = useTemplateRef<HTMLElement>("toggle");

const bindings = computed(() => family.toggleAttrs(props.as, attrs));
const state = computed(() => family.state());

defineExpose({
  focus: () => element.value?.focus(),
});
</script>

<template>
  <component :is="props.as" ref="toggle" v-bind="bindings">
    <slot
      :visible="state.visible"
      :capsLock="state.capsLock"
      :filled="state.filled"
      :disabled="state.disabled"
      :readonly="state.readonly"
      :required="state.required"
    />
  </component>
</template>
