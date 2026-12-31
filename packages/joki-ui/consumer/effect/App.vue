<script setup lang="ts" vapor>
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { shallowRef } from "vue";
import {
  JokiCombobox,
  JokiComboboxContent,
  JokiComboboxInput,
  JokiComboboxList,
  JokiComboboxOption,
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  type JokiComboboxItem,
} from "joki-ui";
import {
  extractEffectError,
  provideJokiLayer,
  useAtomOptions,
  useEffectAction,
  useEffectOptions,
  useEffectToast,
  useEffectTriggerLoader,
} from "joki-ui/effect";

provideJokiLayer(Layer.empty);

const registry = AtomRegistry.make();
const staticAtom = Atom.make(
  AsyncResult.success<readonly JokiComboboxItem<string>[], string>([{ value: "alpha", label: "Alpha" }]),
);
const atomOptions = useAtomOptions(() => staticAtom, { registry });

const asyncOptions = useEffectOptions<JokiComboboxItem<string>, string>((query) =>
  Effect.succeed([{ value: query || "init", label: query || "Init" }]),
);
const onAction = useEffectAction((_value) => Effect.void);
const _triggerLoader = useEffectTriggerLoader((_query) => Effect.succeed([{ value: "a", label: "A" }]));
const _runToast = useEffectToast();
void _triggerLoader;
void _runToast;

const chosen = shallowRef<string | undefined>(undefined);

function isStringError(value: unknown): value is string {
  return typeof value === "string";
}
</script>

<template>
  <main>
    <JokiMenu :on-action="onAction">
      <JokiMenuTrigger>Effect Menu</JokiMenuTrigger>
      <JokiMenuContent aria-label="Effect Menu">
        <JokiMenuItem value="save" v-slot="{ error }">
          Save {{ extractEffectError(error, isStringError) ?? "" }}
        </JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>
    <JokiCombobox v-model="chosen" :options="atomOptions.items" :status="asyncOptions.status">
      <JokiComboboxInput aria-label="Atom items" />
      <JokiComboboxContent>
        <JokiComboboxList aria-label="Atom items">
          <JokiComboboxOption v-for="(item, index) in atomOptions.items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
      </JokiComboboxContent>
    </JokiCombobox>
  </main>
</template>
