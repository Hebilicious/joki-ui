<script setup lang="ts">
import type * as ManagedRuntime from "effect/ManagedRuntime";
import {
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
  JokiTriggerMenuStatus,
  type JokiTriggerMenuItemData,
  type TriggerDefinition,
} from "../../../src/index.js";
import {
  provideJokiRuntime,
  useEffectTriggerLoader,
  type EffectTriggerItemsLoader,
} from "../../../src/effect/index.js";

const props = defineProps<{
  readonly load: EffectTriggerItemsLoader<JokiTriggerMenuItemData, unknown, never>;
  readonly runtime?: ManagedRuntime.ManagedRuntime<never, never> | undefined;
}>();

if (props.runtime !== undefined) {
  provideJokiRuntime(props.runtime);
}

const loader = useEffectTriggerLoader(props.load);
const triggers: readonly TriggerDefinition[] = [{ char: "@", items: loader }];
</script>

<template>
  <JokiTriggerMenu :triggers="triggers">
    <template #default="{ items, status }">
      <JokiTriggerMenuInput aria-label="Composer" />
      <JokiTriggerMenuContent>
        <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiTriggerMenuItem>
      </JokiTriggerMenuContent>
      <JokiTriggerMenuStatus />
      <output data-testid="trigger-status">{{ status }}</output>
    </template>
  </JokiTriggerMenu>
</template>
