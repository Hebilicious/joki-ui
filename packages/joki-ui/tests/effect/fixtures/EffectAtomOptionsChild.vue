<script setup lang="ts">
import { useAtomValue, type AsyncResult, type Atom } from "@effect/atom-vue";
import { shallowRef } from "vue";
import {
  JokiCombobox,
  JokiComboboxContent,
  JokiComboboxInput,
  JokiComboboxList,
  JokiComboboxOption,
  type AsyncOptionsPage,
  type JokiComboboxItem,
} from "../../../src/index.js";
import { useAtomOptions } from "../../../src/effect/index.js";

const props = withDefaults(
  defineProps<{
    readonly getAtom: (query: string) => Atom.Atom<AsyncResult.AsyncResult<AsyncOptionsPage<JokiComboboxItem<string>>, string>>;
    readonly keepPrevious?: boolean | undefined;
    readonly viaRef?: boolean | undefined;
  }>(),
  { keepPrevious: true, viaRef: false },
);

const query = shallowRef("initial");
const model = shallowRef<string | null>(null);
const options = props.viaRef
  ? useAtomOptions(useAtomValue(() => props.getAtom(query.value)), { keepPrevious: props.keepPrevious })
  : useAtomOptions(() => props.getAtom(query.value), { keepPrevious: props.keepPrevious });

function switchQuery(next: string): void {
  query.value = next;
}
</script>

<template>
  <div>
    <button type="button" @click="switchQuery('second')">Switch query</button>
    <JokiCombobox v-model="model" :options="options.items" :status="options.status">
      <JokiComboboxInput aria-label="Atom options" />
      <JokiComboboxContent>
        <JokiComboboxList aria-label="Atom options">
          <JokiComboboxOption v-for="(item, index) in options.items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
      </JokiComboboxContent>
    </JokiCombobox>
    <output data-testid="atom-status">{{ options.status }}</output>
    <output data-testid="atom-waiting">{{ options.waiting }}</output>
    <output data-testid="atom-error">{{ options.error ?? "" }}</output>
    <output data-testid="atom-has-more">{{ options.hasMore }}</output>
    <output data-testid="atom-items">{{ options.items.map((item) => item.label).join(",") }}</output>
  </div>
</template>
