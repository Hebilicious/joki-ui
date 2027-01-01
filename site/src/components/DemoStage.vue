<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiTabs, JokiTabsList, JokiTabsPanel, JokiTabsTab } from "joki-ui";

const props = defineProps<{
  readonly title: string;
  readonly filename: string;
  readonly codeHtml: string;
}>();

const tab = ref("preview");
const localRtl = ref(false);
</script>

<template>
  <div class="demo-stage">
    <JokiTabs v-model="tab" class="demo-tabs">
      <div class="demo-bar">
        <JokiTabsList class="demo-tablist" :aria-label="`${props.title} example view`">
          <JokiTabsTab value="preview" class="demo-tab">
            <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Preview
          </JokiTabsTab>
          <JokiTabsTab value="code" class="demo-tab">
            <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" /></svg>
            Code
          </JokiTabsTab>
        </JokiTabsList>
        <div v-if="tab === 'preview'" class="demo-controls">
          <button
            type="button"
            class="demo-chip"
            :aria-pressed="localRtl"
            title="Toggle RTL direction inside this demo"
            @click="localRtl = !localRtl"
          >
            {{ localRtl ? "RTL" : "LTR" }}
          </button>
        </div>
      </div>

      <JokiTabsPanel value="preview" class="demo-preview-panel" data-search-ignore>
        <div class="demo-canvas" :dir="localRtl ? 'rtl' : 'ltr'">
          <slot />
        </div>
      </JokiTabsPanel>

      <JokiTabsPanel value="code" class="demo-code-panel">
        <figure class="code-frame demo-code-frame" data-language="vue">
          <figcaption>
            <span>{{ props.filename }}</span>
            <button type="button" class="copy-code" aria-label="Copy example code"><span>Copy</span></button>
          </figcaption>
          <div class="demo-code-html" v-html="props.codeHtml" />
        </figure>
      </JokiTabsPanel>
    </JokiTabs>
  </div>
</template>
