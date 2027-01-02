<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { TOKEN_INPUT, TOKEN_INPUT_TOKEN } from "./token-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });

const attrs = useAttrs();
const tokenInput = useFamily(TOKEN_INPUT, "JokiTokenInputTokenRemove", "JokiTokenInput");
const scope = useFamily(TOKEN_INPUT_TOKEN, "JokiTokenInputTokenRemove", "JokiTokenInput");
if (scope.rootId !== tokenInput.id) {
  throw new Error("<JokiTokenInputTokenRemove> must be used inside <JokiTokenInput>");
}

function holdFocus(event: Event): void {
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
  <component :is="props.as" v-bind="bindings">
    <slot />
  </component>
</template>
