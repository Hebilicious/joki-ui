<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";
import {
  JokiScrollArea,
  JokiScrollAreaContent,
  JokiScrollAreaCorner,
  JokiScrollAreaScrollbar,
  JokiScrollAreaScrollToEnd,
  JokiScrollAreaThumb,
  JokiScrollAreaViewport,
  type ScrollAreaOrientation,
  type ScrollAreaScrollOptions,
  type ScrollAreaType,
} from "../../../src/index.js";

export interface ExposedScrollAreaApi {
  readonly scrollToEnd: (options?: ScrollAreaScrollOptions) => void;
  readonly scrollToStart: (options?: ScrollAreaScrollOptions) => void;
  readonly isAtEnd: () => boolean;
  readonly isAtStart: () => boolean;
  readonly isSticking: () => boolean;
}

const props = withDefaults(
  defineProps<{
    readonly type?: ScrollAreaType;
    readonly scrollHideDelay?: number;
    readonly nativeOnly?: boolean;
    readonly tagsOrientation?: ScrollAreaOrientation;
    readonly dir?: "ltr" | "rtl" | undefined;
    readonly showShort?: boolean;
    readonly showGallery?: boolean;
    readonly showChat?: boolean;
    readonly onApi?:
      | ((apis: {
          readonly gallery: ExposedScrollAreaApi | null;
          readonly chat: ExposedScrollAreaApi | null;
        }) => void)
      | undefined;
  }>(),
  {
    type: "hover",
    scrollHideDelay: 200,
    nativeOnly: false,
    tagsOrientation: "vertical",
    dir: undefined,
    showShort: true,
    showGallery: true,
    showChat: true,
    onApi: undefined,
  },
);

const galleryArea = useTemplateRef<ExposedScrollAreaApi>("galleryArea");
const chatArea = useTemplateRef<ExposedScrollAreaApi>("chatArea");

onMounted(() => {
  props.onApi?.({ gallery: galleryArea.value, chat: chatArea.value });
});

const messages = ref(Array.from({ length: 20 }, (_, index) => `Message ${index + 1}`));
const hasImage = ref(false);
const imageLoaded = ref(false);

function addMessage(): void {
  messages.value = [...messages.value, `Message ${messages.value.length + 1}`];
}

function streamText(): void {
  const next = [...messages.value];
  const last = next.length - 1;
  next[last] = `${next[last]} more streamed words`;
  messages.value = next;
}

function addImage(): void {
  hasImage.value = true;
  imageLoaded.value = false;
}

function loadImages(): void {
  imageLoaded.value = true;
}
</script>

<template>
  <div class="sa-fixture" :dir="props.dir">
    <button type="button" class="sa-before">Before</button>

    <JokiScrollArea
      class="sa-root sa-tags"
      :type="props.type"
      :scroll-hide-delay="props.scrollHideDelay"
    >
      <JokiScrollAreaViewport class="sa-viewport" role="region" aria-label="Tags">
        <JokiScrollAreaContent class="sa-content">
          <p v-for="n in 40" :key="n" class="sa-item">Tag {{ n }}</p>
        </JokiScrollAreaContent>
      </JokiScrollAreaViewport>
      <JokiScrollAreaScrollbar
        v-if="!props.nativeOnly"
        class="sa-scrollbar"
        :orientation="props.tagsOrientation"
      >
        <JokiScrollAreaThumb class="sa-thumb" />
      </JokiScrollAreaScrollbar>
    </JokiScrollArea>

    <JokiScrollArea
      v-if="props.showGallery"
      ref="galleryArea"
      class="sa-root sa-gallery"
      :type="props.type"
      :scroll-hide-delay="props.scrollHideDelay"
    >
      <JokiScrollAreaViewport class="sa-viewport" role="region" aria-label="Gallery">
        <JokiScrollAreaContent class="sa-content sa-gallery-content">
          <div class="sa-grid">
            <a
              v-for="n in 36"
              :key="n"
              class="sa-card"
              :href="`#art-${n}`"
              @click.prevent
            >
              Artwork {{ n }}
            </a>
          </div>
        </JokiScrollAreaContent>
      </JokiScrollAreaViewport>
      <JokiScrollAreaScrollbar class="sa-scrollbar" orientation="vertical">
        <JokiScrollAreaThumb class="sa-thumb" />
      </JokiScrollAreaScrollbar>
      <JokiScrollAreaScrollbar class="sa-scrollbar" orientation="horizontal">
        <JokiScrollAreaThumb class="sa-thumb" />
      </JokiScrollAreaScrollbar>
      <JokiScrollAreaCorner class="sa-corner" />
    </JokiScrollArea>

    <JokiScrollArea
      v-if="props.showShort"
      class="sa-root sa-short"
      :type="props.type"
      :scroll-hide-delay="props.scrollHideDelay"
    >
      <JokiScrollAreaViewport class="sa-viewport" role="region" aria-label="Short">
        <JokiScrollAreaContent class="sa-content">
          <p class="sa-item">One</p>
          <p class="sa-item">Two</p>
        </JokiScrollAreaContent>
      </JokiScrollAreaViewport>
      <JokiScrollAreaScrollbar class="sa-scrollbar" orientation="vertical">
        <JokiScrollAreaThumb class="sa-thumb" />
      </JokiScrollAreaScrollbar>
    </JokiScrollArea>

    <JokiScrollArea
      v-if="props.showChat"
      ref="chatArea"
      class="sa-root sa-chat"
      :type="props.type"
      :scroll-hide-delay="props.scrollHideDelay"
      stick-to-end
    >
      <JokiScrollAreaViewport class="sa-viewport" role="region" aria-label="Messages">
        <JokiScrollAreaContent class="sa-content">
          <p v-for="(message, index) in messages" :key="index" class="sa-item">{{ message }}</p>
          <div
            v-if="hasImage"
            class="sa-image-box"
            :style="{ height: imageLoaded ? '160px' : '20px' }"
          >
            Image
          </div>
        </JokiScrollAreaContent>
      </JokiScrollAreaViewport>
      <JokiScrollAreaScrollbar class="sa-scrollbar" orientation="vertical">
        <JokiScrollAreaThumb class="sa-thumb" />
      </JokiScrollAreaScrollbar>
      <JokiScrollAreaScrollToEnd class="sa-jump">Jump to latest</JokiScrollAreaScrollToEnd>
    </JokiScrollArea>

    <div v-if="props.showChat" class="sa-controls">
      <button type="button" @click="addMessage">Add message</button>
      <button type="button" @click="streamText">Stream</button>
      <button type="button" @click="addImage">Add image</button>
      <button type="button" @click="loadImages">Load images</button>
    </div>
  </div>
</template>

<style>
.sa-fixture {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px;
}

.sa-root {
  width: 240px;
  height: 160px;
  border: 1px solid #cbd5e1;
  box-sizing: border-box;
}

.sa-viewport {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.sa-content {
  padding: 8px;
  box-sizing: border-box;
}

.sa-item {
  margin: 0 0 8px;
  line-height: 20px;
}

.sa-grid {
  display: grid;
  grid-template-columns: repeat(6, 100px);
  gap: 8px;
  width: 640px;
}

.sa-card {
  display: block;
  height: 44px;
  background: #f1f5f9;
}

.sa-scrollbar {
  box-sizing: border-box;
  padding: 2px;
  background: rgba(15, 23, 42, 0.08);
  opacity: 0;
}

.sa-scrollbar[data-state="visible"] {
  opacity: 1;
}

.sa-scrollbar[data-orientation="vertical"] {
  width: 12px;
}

.sa-scrollbar[data-orientation="horizontal"] {
  height: 12px;
}

.sa-thumb {
  width: 100%;
  height: 100%;
  background: #475569;
  border-radius: 9999px;
}

.sa-corner {
  background: rgba(15, 23, 42, 0.14);
}

.sa-jump {
  position: absolute;
  right: 16px;
  bottom: 12px;
}

.sa-jump[data-state="hidden"] {
  opacity: 0;
}
</style>
