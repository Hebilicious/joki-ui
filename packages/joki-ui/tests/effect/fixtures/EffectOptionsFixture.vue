<script setup lang="ts">
import * as Cause from "effect/Cause";
import type * as Duration from "effect/Duration";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import {
  JokiCombobox,
  JokiComboboxContent,
  JokiComboboxEmpty,
  JokiComboboxInput,
  JokiComboboxList,
  JokiComboboxOption,
  JokiComboboxStatus,
  type ComboboxQueryChangeDetails,
  type JokiComboboxItem,
} from "../../../src/index.js";
import {
  provideJokiRuntime,
  useEffectOptions,
  type EffectOptionsLoader,
} from "../../../src/effect/index.js";

export interface SearchError {
  readonly _tag: "SearchError";
  readonly code: number;
}

const props = withDefaults(
  defineProps<{
    readonly load: EffectOptionsLoader<JokiComboboxItem<string>, SearchError, never>;
    readonly runtime?: ManagedRuntime.ManagedRuntime<never, never> | undefined;
    readonly debounce?: Duration.Input | undefined;
    readonly minLength?: number | undefined;
    readonly immediate?: boolean | undefined;
  }>(),
  {
    runtime: undefined,
    debounce: "200 millis",
    minLength: 0,
    immediate: false,
  },
);

if (props.runtime !== undefined) {
  provideJokiRuntime(props.runtime);
}

const model = defineModel<string | null>({ default: null });

const options = useEffectOptions<JokiComboboxItem<string>, SearchError>(props.load, {
  debounce: props.debounce,
  minLength: props.minLength,
  immediate: props.immediate,
});

function handleQueryChange(next: string, details: ComboboxQueryChangeDetails): void {
  if (details.reason === "input-change") {
    options.setQuery(next);
  }
}
</script>

<template>
  <div>
    <JokiCombobox
      v-model="model"
      :options="options.items"
      :status="options.status"
      @query-change="handleQueryChange"
      @load-more="options.loadMore()"
    >
      <JokiComboboxInput aria-label="Search packages" />
      <button type="button" @click="options.reload()">Reload</button>
      <button type="button" @click="options.loadMore()">Load more</button>
      <button type="button" @click="options.cancel()">Cancel</button>
      <JokiComboboxContent>
        <JokiComboboxStatus />
        <JokiComboboxList aria-label="Search packages">
          <JokiComboboxOption v-for="(item, index) in options.items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
        <JokiComboboxEmpty>No results</JokiComboboxEmpty>
      </JokiComboboxContent>
    </JokiCombobox>
    <output data-testid="items">{{ options.items.map((item) => item.label).join(",") }}</output>
    <output data-testid="status">{{ options.status }}</output>
    <output data-testid="has-more">{{ options.hasMore }}</output>
    <output data-testid="error">{{ options.error ? `${options.error._tag}:${options.error.code}` : "" }}</output>
    <output data-testid="cause-kind">
      {{ options.cause === null ? "none" : Cause.hasFails(options.cause) ? "fail" : Cause.hasDies(options.cause) ? "die" : "interrupt" }}
    </output>
  </div>
</template>
