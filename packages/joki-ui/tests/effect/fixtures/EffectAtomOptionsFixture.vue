<script setup lang="ts">
import { registryKey, type AsyncResult, type Atom, type AtomRegistry } from "@effect/atom-vue";
import { provide } from "vue";
import type { AsyncOptionsPage, JokiComboboxItem } from "../../../src/index.js";
import EffectAtomOptionsChild from "./EffectAtomOptionsChild.vue";

const props = withDefaults(
  defineProps<{
    readonly registry: AtomRegistry.AtomRegistry;
    readonly getAtom: (query: string) => Atom.Atom<AsyncResult.AsyncResult<AsyncOptionsPage<JokiComboboxItem<string>>, string>>;
    readonly keepPrevious?: boolean | undefined;
    readonly viaRef?: boolean | undefined;
  }>(),
  { keepPrevious: true, viaRef: false },
);

provide(registryKey, props.registry);
</script>

<template>
  <EffectAtomOptionsChild :get-atom="props.getAtom" :keep-previous="props.keepPrevious" :via-ref="props.viaRef" />
</template>
