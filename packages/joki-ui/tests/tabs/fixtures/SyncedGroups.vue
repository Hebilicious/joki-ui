<script setup lang="ts">
import SyncedGroup from "./SyncedGroup.vue";

/* Several tab groups, each its own component with its own call to useSyncedChoice, as the code groups of a docs page. */
const props = withDefaults(
  defineProps<{
    readonly syncKey?: string;
    readonly groups: readonly { readonly label: string; readonly values: readonly string[] }[];
    readonly remember?: boolean;
  }>(),
  { syncKey: "joki-tabs:manager", remember: true },
);
</script>

<template>
  <div>
    <SyncedGroup
      v-for="group in props.groups"
      :key="group.label"
      :sync-key="props.syncKey"
      :label="group.label"
      :values="group.values"
      :remember="props.remember"
    />
  </div>
</template>
