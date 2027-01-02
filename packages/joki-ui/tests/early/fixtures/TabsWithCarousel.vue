<script setup lang="ts">
import {
  JokiCarousel,
  JokiCarouselContent,
  JokiCarouselIndicator,
  JokiCarouselIndicatorGroup,
  JokiCarouselItem,
  JokiCarouselViewport,
  JokiTabs,
  JokiTabsList,
  JokiTabsPanel,
  JokiTabsTab,
} from "../../../src/index.ts";
</script>

<template>
  <div>
    <JokiTabs model-value="npm">
      <JokiTabsList aria-label="Package managers">
        <JokiTabsTab value="npm">npm</JokiTabsTab>
        <JokiTabsTab value="pnpm">pnpm</JokiTabsTab>
      </JokiTabsList>
      <JokiTabsPanel value="npm">npm install</JokiTabsPanel>
      <JokiTabsPanel value="pnpm">pnpm add</JokiTabsPanel>
    </JokiTabs>

    <JokiCarousel aria-label="Featured slides">
      <JokiCarouselViewport>
        <JokiCarouselContent>
          <JokiCarouselItem>Slide 1</JokiCarouselItem>
          <JokiCarouselItem>Slide 2</JokiCarouselItem>
        </JokiCarouselContent>
      </JokiCarouselViewport>
      <JokiCarouselIndicatorGroup aria-label="Slide indicators">
        <JokiCarouselIndicator :page="1">Go to slide 1</JokiCarouselIndicator>
        <JokiCarouselIndicator :page="2">Go to slide 2</JokiCarouselIndicator>
      </JokiCarouselIndicatorGroup>
    </JokiCarousel>

    <div role="tablist" aria-label="External tabs">
      <button type="button" role="tab" data-value="ext-1" aria-selected="true" tabindex="0">External 1</button>
      <button type="button" role="tab" data-value="ext-2" aria-selected="false" tabindex="-1">External 2</button>
    </div>
  </div>
</template>
