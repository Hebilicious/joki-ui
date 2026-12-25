<script setup lang="ts">
import { shallowRef } from "vue";
import JokiDrawer from "../../../src/drawer/JokiDrawer.vue";
import JokiDrawerClose from "../../../src/drawer/JokiDrawerClose.vue";
import JokiDrawerContent from "../../../src/drawer/JokiDrawerContent.vue";
import JokiDrawerDescription from "../../../src/drawer/JokiDrawerDescription.vue";
import JokiDrawerTitle from "../../../src/drawer/JokiDrawerTitle.vue";
import JokiDrawerTrigger from "../../../src/drawer/JokiDrawerTrigger.vue";
import type { JokiDrawerSide } from "../../../src/drawer/drawer-context.js";

const props = withDefaults(
  defineProps<{
    readonly side?: JokiDrawerSide;
    readonly dismissible?: boolean;
    readonly withTrigger?: boolean;
    readonly autofocusAction?: boolean;
    readonly textOnly?: boolean;
    readonly nested?: boolean;
    readonly tall?: boolean;
    readonly scrollable?: boolean;
    readonly animated?: boolean;
  }>(),
  {
    side: "bottom",
    dismissible: true,
    withTrigger: true,
    autofocusAction: false,
    textOnly: false,
    nested: false,
    tall: false,
    scrollable: false,
    animated: false,
  },
);

const open = defineModel<boolean>("open", { default: false });
const nestedOpen = shallowRef(false);
const actionClicks = shallowRef(0);
</script>

<template>
  <div :class="{ tall: props.tall }">
    <JokiDrawer v-model:open="open" :side="props.side" :dismissible="props.dismissible">
      <JokiDrawerTrigger v-if="props.withTrigger" class="drawer-trigger">Open menu</JokiDrawerTrigger>
      <JokiDrawerContent
        :class="['drawer-sheet', `drawer-sheet--${props.side}`, { 'drawer-sheet--animated': props.animated }]"
        has-title
        has-description
      >
        <JokiDrawerTitle>Navigation</JokiDrawerTitle>
        <JokiDrawerDescription>Browse documentation sections.</JokiDrawerDescription>
        <div data-testid="drag-surface" class="drag-surface">Drag area</div>
        <div data-testid="no-drag-zone" data-drawer-no-drag class="no-drag-zone">No drag</div>
        <div v-if="props.scrollable" data-testid="scroll-area" class="scroll-area">
          <div class="scroll-inner">Scrollable content</div>
        </div>
        <template v-if="!props.textOnly">
          <label>Filter <input type="text" /></label>
          <button
            type="button"
            :autofocus="props.autofocusAction || undefined"
            @click="actionClicks += 1"
          >
            Run action
          </button>
          <JokiDrawer v-if="props.nested" v-model:open="nestedOpen" :side="props.side">
            <JokiDrawerTrigger>Details</JokiDrawerTrigger>
            <JokiDrawerContent :class="['drawer-sheet', `drawer-sheet--${props.side}`, 'drawer-sheet--nested']">
              <JokiDrawerTitle>Nested details</JokiDrawerTitle>
              <div data-testid="nested-drag-surface" class="drag-surface">Nested drag area</div>
              <button type="button">Nested action</button>
              <JokiDrawerClose>Close nested</JokiDrawerClose>
            </JokiDrawerContent>
          </JokiDrawer>
          <JokiDrawerClose>Close</JokiDrawerClose>
        </template>
      </JokiDrawerContent>
    </JokiDrawer>
    <button type="button" @click="open = true">Open externally</button>
    <p data-testid="open-state">{{ open ? "open" : "closed" }}</p>
    <p data-testid="action-count">{{ actionClicks }}</p>
  </div>
</template>

<style>
.tall {
  height: 300vh;
}

.drawer-sheet {
  position: fixed;
  margin: 0;
  padding: 16px;
  border: 0;
  box-sizing: border-box;
  background: white;
}

.drawer-sheet--bottom {
  inset: auto 0 0 0;
  width: 100%;
  height: 300px;
}

.drawer-sheet--top {
  inset: 0 0 auto 0;
  width: 100%;
  height: 300px;
}

.drawer-sheet--left {
  inset: 0 auto 0 0;
  width: 300px;
  height: 100%;
}

.drawer-sheet--right {
  inset: 0 0 0 auto;
  width: 300px;
  height: 100%;
}

.drawer-sheet--nested {
  height: 240px;
}

.drag-surface {
  height: 40px;
}

.no-drag-zone {
  height: 32px;
}

.scroll-area {
  height: 80px;
  overflow-y: auto;
}

.scroll-inner {
  height: 320px;
}

@keyframes joki-drawer-test-exit {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.drawer-sheet--animated[data-state="closed"] {
  animation: joki-drawer-test-exit 160ms linear forwards;
}
</style>
