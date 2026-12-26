<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { TOKEN_INPUT, TOKEN_INPUT_TOKEN } from "./token-input-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "span" });

const attrs = useAttrs();
const tokenInput = useFamily(TOKEN_INPUT, "JokiTokenInputTokenRemove", "JokiTokenInput");
const scope = useFamily(TOKEN_INPUT_TOKEN, "JokiTokenInputTokenRemove", "JokiTokenInput");
if (scope.rootId !== tokenInput.id) {
  throw new Error("<JokiTokenInputTokenRemove> must be used inside <JokiTokenInput>");
}

const elementRef = useTemplateRef<HTMLElement>("remove");

const FIELD_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

function holdFocus(event: Event): void {
  const target = event.target instanceof Element ? event.target : null;
  const field = target?.closest(FIELD_SELECTOR) ?? null;
  if (field !== null && !field.contains(elementRef.value)) return;
  event.preventDefault();
}

function onClick(event: MouseEvent): void {
  tokenInput.removeByPress(scope.tokenId, event);
}

const bindings = computed(() =>
  mergeProps(
    {
      "data-joki-token-remove": "",
      "aria-hidden": "true",
      "data-disabled": tokenInput.disabled() ? "" : undefined,
      "data-readonly": tokenInput.readonly() ? "" : undefined,
      onPointerdown: holdFocus,
      onMousedown: holdFocus,
      onClick,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="remove" v-bind="bindings">
    <slot />
  </component>
</template>
