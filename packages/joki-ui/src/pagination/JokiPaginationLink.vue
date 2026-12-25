<script setup lang="ts">
import { computed, onBeforeUnmount, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { PAGINATION, type PaginationLinkState } from "./pagination-context.js";
import { clampPage } from "./pagination-range.js";
import { buildPaginationControlBindings } from "./use-joki-pagination.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: PaginationLinkState): unknown;
}>();

const props = defineProps<{
  readonly page: number;
  readonly as?: string | undefined;
}>();

const attrs = useAttrs();
const control = useTemplateRef<HTMLElement>("control");
const pagination = useFamily(PAGINATION, "JokiPaginationLink", "JokiPagination");

const id = useId();
const unregister = pagination.registerLink(
  id,
  () => props.page,
  () => control.value,
);
onBeforeUnmount(unregister);

const tag = computed<string>(() => props.as ?? (pagination.hasHref.value ? "a" : "button"));
const current = computed<boolean>(() => props.page === pagination.page.value);
const disabled = computed<boolean>(() => pagination.disabled.value);

const bindings = computed<Record<string, unknown>>(() => {
  const getHref = pagination.getHref();
  const targetPage = clampPage(props.page, pagination.pageCount.value);
  return buildPaginationControlBindings({
    tag: tag.value,
    hasHref: pagination.hasHref.value,
    href: getHref?.(targetPage),
    disabled: disabled.value,
    current: current.value,
    attrs,
    element: control,
    onPress: (event, el) => pagination.pressLink(props.page, event, el),
  });
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="tag" ref="control" v-bind="bindings">
    <slot :page="props.page" :current="current" :disabled="disabled">{{ props.page }}</slot>
  </component>
</template>
