<script setup lang="ts" vapor>
import {
  JokiCarousel,
  JokiCarouselContent,
  JokiCarouselIndicator,
  JokiCarouselIndicatorGroup,
  JokiCarouselItem,
  JokiCarouselNext,
  JokiCarouselPrevious,
  JokiCarouselViewport,
} from "joki-ui";

const slides = [
  { id: "1", title: "Native Top Layer", note: "Zero overflow clipping across popovers, menus, and dialogs." },
  { id: "2", title: "XState Machines", note: "Explicit state transitions for hover corridors, focus, and async actions." },
  { id: "3", title: "WAI-ARIA Verified", note: "Tested in Chromium across LTR, RTL, SSR, and model-based traces." },
] as const;
</script>

<template>
  <JokiCarousel aria-label="Highlights" loop class="jk-stack" style="max-width: 420px">
    <JokiCarouselViewport style="overflow: hidden; border: 1px solid var(--line); border-radius: 10px">
      <JokiCarouselContent style="display: flex">
        <JokiCarouselItem v-for="slide in slides" :key="slide.id" style="flex: 0 0 100%; padding: 20px; background: var(--surface)">
          <strong>{{ slide.title }}</strong>
          <p class="jk-muted" style="margin: 6px 0 0">{{ slide.note }}</p>
        </JokiCarouselItem>
      </JokiCarouselContent>
    </JokiCarouselViewport>
    <div class="jk-row" style="justify-content: space-between">
      <JokiCarouselPrevious class="jk-btn">Prev</JokiCarouselPrevious>
      <JokiCarouselIndicatorGroup class="jk-row" style="gap: 6px" aria-label="Slides">
        <JokiCarouselIndicator v-for="(slide, index) in slides" :key="slide.id" class="jk-btn" style="height: 28px; padding: 0 10px">
          {{ index + 1 }}
        </JokiCarouselIndicator>
      </JokiCarouselIndicatorGroup>
      <JokiCarouselNext class="jk-btn">Next</JokiCarouselNext>
    </div>
  </JokiCarousel>
</template>
