<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { TOKEN_INPUT, TOKEN_INPUT_TOKEN } from "./token-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { Token } from "../shared/text-editor.js";

defineSlots<{
  default?: (props: {
      token: Token;
      selected: boolean;
      pending: boolean;
      unresolved: boolean;
      disabled: boolean;
      readonly: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });

const attrs = useAttrs();
const tokenInput = useFamily(TOKEN_INPUT, "JokiTokenInputToken", "JokiTokenInput");
const scope = useFamily(TOKEN_INPUT_TOKEN, "JokiTokenInputToken", "JokiTokenInput");
if (scope.rootId !== tokenInput.id) {
  throw new Error("<JokiTokenInputToken> must be used inside <JokiTokenInput>");
}

const state = computed(() => tokenInput.tokenState(scope.tokenId));

const bindings = computed(() => {
  const current = state.value;
  return mergeProps(
    {
      "data-joki-token": "",
      "data-state": current.selected ? "selected" : "unselected",
      "data-token-type": current.token.type,
      "data-pending": current.pending ? "" : undefined,
      "data-unresolved": current.unresolved ? "" : undefined,
      "data-disabled": current.disabled ? "" : undefined,
      "data-readonly": current.readonly ? "" : undefined,
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot v-bind="state" />
  </component>
</template>
