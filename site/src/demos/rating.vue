<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiRating, JokiRatingItem } from "joki-ui";

const score = ref<number | null>(3.5);
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiRating v-model="score" :max="5" :step="0.5" deselectable class="jk-row" aria-label="Rating" v-slot="{ items }">
      <JokiRatingItem
        v-for="index in items"
        :key="index"
        :index="index"
        style="position: relative; display: inline-flex; width: 32px; height: 32px; align-items: center; justify-content: center; font-size: 1.4rem"
        v-slot="{ state }"
      >
        <span :style="{ color: state === 'empty' ? 'var(--line-strong)' : 'var(--amber)' }">
          {{ state === "partial" ? "⯪" : "★" }}
        </span>
      </JokiRatingItem>
    </JokiRating>
    <span class="jk-code-pill">score: {{ score ?? "none" }} / 5</span>
  </div>
</template>
