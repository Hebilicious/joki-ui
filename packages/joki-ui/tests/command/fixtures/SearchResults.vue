<script setup lang="ts">
import { computed, shallowRef } from "vue";
import JokiCommand from "../../../src/command/JokiCommand.vue";
import JokiCommandEmpty from "../../../src/command/JokiCommandEmpty.vue";
import JokiCommandGroup from "../../../src/command/JokiCommandGroup.vue";
import JokiCommandGroupLabel from "../../../src/command/JokiCommandGroupLabel.vue";
import JokiCommandInput from "../../../src/command/JokiCommandInput.vue";
import JokiCommandItem from "../../../src/command/JokiCommandItem.vue";
import JokiCommandList from "../../../src/command/JokiCommandList.vue";
import JokiCommandStatus from "../../../src/command/JokiCommandStatus.vue";

/** A search result as a docs site's search finds it: the results come from the test, never from the query. */
export interface SearchResult {
  readonly label: string;
  readonly section: string;
  readonly disabled?: boolean;
}

const props = withDefaults(defineProps<{ readonly results: readonly SearchResult[]; readonly loop?: boolean }>(), {
  loop: true,
});
defineEmits<{ select: [result: SearchResult] }>();

const query = shallowRef("");
// Each section's results keep their index among all results, which `JokiCommandItem` takes.
const sections = computed(() => {
  const bySection = new Map<string, { result: SearchResult; index: number }[]>();
  props.results.forEach((result, index) => {
    const entries = bySection.get(result.section) ?? [];
    entries.push({ result, index });
    bySection.set(result.section, entries);
  });
  return [...bySection].map(([name, entries]) => ({ name, entries }));
});
</script>

<template>
  <JokiCommand :items="results" :loop="loop" @select="$emit('select', $event)">
    <JokiCommandInput v-model="query" aria-label="Search the docs" />
    <JokiCommandStatus />
    <JokiCommandList class="results" aria-label="Results">
      <JokiCommandGroup v-for="section in sections" :key="section.name">
        <JokiCommandGroupLabel>{{ section.name }}</JokiCommandGroupLabel>
        <JokiCommandItem v-for="entry in section.entries" :key="entry.result.label" :index="entry.index">
          {{ entry.result.label }}
        </JokiCommandItem>
      </JokiCommandGroup>
    </JokiCommandList>
    <JokiCommandEmpty>No results</JokiCommandEmpty>
  </JokiCommand>
</template>

<style scoped>
.results > [role="group"] > [role="option"] {
  height: 32px;
}
</style>
