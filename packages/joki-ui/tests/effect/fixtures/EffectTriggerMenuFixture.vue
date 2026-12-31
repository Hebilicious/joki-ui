<script setup lang="ts">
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
  useEffectTriggerLoader,
  type EffectTriggerItemsLoader,
} from "../../../src/effect/index.js";

const props = defineProps<{
  readonly load: EffectTriggerItemsLoader<JokiTriggerMenuItemData, unknown, never>;
}>();

const loader = useEffectTriggerLoader(props.load);
const triggers: readonly TriggerDefinition[] = [{ char: "@", items: loader }];
</script>

<template>
  <JokiTriggerMenu :triggers="triggers">
    <template #default="{ items }">
      <JokiTriggerMenuInput aria-label="Composer" />
      <JokiTriggerMenuContent>
        <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiTriggerMenuItem>
      </JokiTriggerMenuContent>
      <JokiTriggerMenuStatus />
    </template>
  </JokiTriggerMenu>
</template>
