<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { PASSWORD_INPUT } from "./password-input-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly id?: string | undefined;
  }>(),
  { id: undefined },
);

const attrs = useAttrs();
const family = useFamily(PASSWORD_INPUT, "JokiPasswordInputControl", "JokiPasswordInput");
const element = useTemplateRef<HTMLInputElement>("control");

watch(
  () => props.id,
  (id) => {
    family.syncControlId(id);
  },
  { immediate: true, flush: "sync" },
);

const bindings = computed(() => family.controlAttrs(attrs));

onMounted(() => {
  family.registerControl(element.value);
});

onBeforeUnmount(() => {
  family.registerControl(null);
});

defineExpose({
  focus: () => element.value?.focus(),
});
</script>

<template>
  <input ref="control" v-bind="bindings" />
</template>
