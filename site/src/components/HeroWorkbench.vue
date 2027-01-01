<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import {
  JokiDialog,
  JokiDialogClose,
  JokiDialogContent,
  JokiDialogDescription,
  JokiDialogTitle,
  JokiDialogTrigger,
  JokiMenu,
  JokiMenuCheckboxItem,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
  JokiSegmentedControl,
  JokiSegmentedControlIndicator,
  JokiSegmentedControlItem,
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectTrigger,
  JokiSlider,
  JokiSliderControl,
  JokiSliderRange,
  JokiSliderThumb,
  JokiSliderTrack,
  JokiSwitch,
  JokiSwitchThumb,
  toast,
} from "joki-ui";

type Skin = "kite" | "paper" | "brutal" | "raw";

const skin = ref<Skin>("kite");
const popoverOpen = ref(false);
const menuOpen = ref(false);
const dialogOpen = ref(false);
const selectOpen = ref(false);
const pinned = ref(true);
const enabled = ref(true);
const threshold = ref(68);
const lastEvent = ref("Click any control or switch skins above");

const runtimes = [
  { value: "vapor", label: "Vue 3.6 Vapor" },
  { value: "nuxt", label: "Nuxt + joki-ui/nuxt" },
  { value: "effect", label: "Effect v4 Runtime" },
  { value: "early", label: "joki-ui/early SSR" },
] as const;

const runtime = ref<string>("vapor");
const chosenRuntime = computed(() => runtimes.find((r) => r.value === runtime.value) ?? runtimes[0]);

const activeTopLayer = computed(() => popoverOpen.value || menuOpen.value || dialogOpen.value || selectOpen.value);

const fireMenuAction = (action: string): void => {
  lastEvent.value = `JokiMenu @select → "${action}"`;
  toast.success(`Menu: ${action}`, { description: "Rendered via JokiToastRegion in the top layer.", duration: 2200 });
};

const onSwitch = (val: boolean): void => {
  enabled.value = val;
  lastEvent.value = `JokiSwitch → data-state="${val ? "checked" : "unchecked"}"`;
};

const onSlider = (val: number | number[]): void => {
  const n = Array.isArray(val) ? (val[0] ?? 0) : val;
  threshold.value = n;
  lastEvent.value = `JokiSlider → aria-valuenow="${n}"`;
};

const onRuntimeChange = (val: string): void => {
  runtime.value = val;
  lastEvent.value = `JokiSelect → value="${val}"`;
};
</script>

<template>
  <section class="workbench" aria-label="Interactive joki-ui workbench">
    <div class="workbench-top">
      <span class="workbench-eyebrow">
        <span class="workbench-dot" aria-hidden="true" />
        LIVE VAPOR WORKBENCH
      </span>
      <JokiSegmentedControl v-model="skin" class="skin-switch" aria-label="Component styling skin">
        <JokiSegmentedControlIndicator class="skin-indicator" />
        <JokiSegmentedControlItem value="kite" class="skin-item">Kite</JokiSegmentedControlItem>
        <JokiSegmentedControlItem value="paper" class="skin-item">Paper</JokiSegmentedControlItem>
        <JokiSegmentedControlItem value="brutal" class="skin-item">Brutal</JokiSegmentedControlItem>
        <JokiSegmentedControlItem value="raw" class="skin-item">Unstyled</JokiSegmentedControlItem>
      </JokiSegmentedControl>
    </div>

    <div class="workbench-clip-box" :data-skin="skin">
      <div class="clip-wall-label">
        <span>overflow: hidden; z-index: 1</span>
        <span class="clip-wall-badge" :data-active="activeTopLayer ? '' : undefined">
          {{ activeTopLayer ? "TOP LAYER ACTIVE" : "CLICK TO BREAK OUT" }}
        </span>
      </div>

      <div class="wb-grid">
        <div class="wb-row">
          <JokiPopover
            v-model:open="popoverOpen"
            :placement="{ side: 'bottom', align: 'start', offset: 8 }"
            @update:open="(o) => (lastEvent = `JokiPopover → data-state=&quot;${o ? 'open' : 'closed'}&quot;`)"
          >
            <JokiPopoverTrigger class="wb-btn">Popover ▾</JokiPopoverTrigger>
            <JokiPopoverContent class="wb-panel" :data-skin="skin" aria-label="Top layer popover">
              <p class="wb-panel-title">Escaped overflow: hidden</p>
              <p class="wb-panel-copy">
                This panel lives in the browser's top layer (<code>popover="manual"</code>) with zero portal hacks.
              </p>
              <button type="button" class="wb-mini-btn" @click="popoverOpen = false">Close</button>
            </JokiPopoverContent>
          </JokiPopover>

          <JokiMenu
            v-model:open="menuOpen"
            :placement="{ side: 'bottom', align: 'start', offset: 8 }"
            @update:open="(o) => (lastEvent = `JokiMenu → data-state=&quot;${o ? 'open' : 'closed'}&quot;`)"
          >
            <JokiMenuTrigger class="wb-btn">Menu ▾</JokiMenuTrigger>
            <JokiMenuContent class="wb-panel" :data-skin="skin" aria-label="Quick actions">
              <JokiMenuItem class="wb-menu-item" @select="fireMenuAction('Deploy preview')">Deploy preview</JokiMenuItem>
              <JokiMenuItem class="wb-menu-item" @select="fireMenuAction('Copy ARIA tree')">Copy ARIA tree</JokiMenuItem>
              <JokiMenuCheckboxItem v-model="pinned" class="wb-menu-item">
                <span>Pin inspector</span>
                <span>{{ pinned ? "✓" : "" }}</span>
              </JokiMenuCheckboxItem>
            </JokiMenuContent>
          </JokiMenu>

          <JokiDialog
            v-model:open="dialogOpen"
            @update:open="(o) => (lastEvent = `JokiDialog → showModal() ${o ? 'open' : 'closed'}`)"
          >
            <JokiDialogTrigger class="wb-btn">Dialog</JokiDialogTrigger>
            <JokiDialogContent class="jk-dialog" has-title has-description>
              <JokiDialogTitle class="jk-dialog-title">Native &lt;dialog&gt; Top Layer</JokiDialogTitle>
              <JokiDialogDescription class="jk-dialog-desc">
                Focus is trapped, background is inert, scroll is locked without layout shift, and Escape closes cleanly.
              </JokiDialogDescription>
              <div class="jk-row">
                <JokiDialogClose class="jk-btn jk-btn-primary">Close dialog</JokiDialogClose>
              </div>
            </JokiDialogContent>
          </JokiDialog>
        </div>

        <div class="wb-controls-row">
          <JokiSelect
            :model-value="runtime"
            :options="runtimes"
            @update:model-value="onRuntimeChange"
            @open-change="(o) => (selectOpen = o)"
          >
            <JokiSelectTrigger class="wb-select-trigger" aria-label="Target runtime">
              <span>{{ chosenRuntime.label }}</span>
              <span aria-hidden="true">▾</span>
            </JokiSelectTrigger>
            <JokiSelectContent class="wb-panel" :data-skin="skin">
              <JokiSelectList aria-label="Target runtime">
                <JokiSelectOption v-for="(opt, index) in runtimes" :key="opt.value" :index="index" class="wb-menu-item">
                  <span>{{ opt.label }}</span>
                  <span v-if="opt.value === runtime">✓</span>
                </JokiSelectOption>
              </JokiSelectList>
            </JokiSelectContent>
          </JokiSelect>

          <label class="wb-switch-label">
            <JokiSwitch :model-value="enabled" class="wb-switch" aria-label="Top layer mode" @update:model-value="onSwitch">
              <JokiSwitchThumb class="wb-switch-thumb" />
            </JokiSwitch>
            <span>{{ enabled ? "Enabled" : "Paused" }}</span>
          </label>
        </div>

        <div class="wb-slider-row">
          <div class="wb-slider-meta">
            <span>Pointer threshold</span>
            <span class="wb-mono">{{ threshold }}%</span>
          </div>
          <JokiSlider :model-value="threshold" :min="0" :max="100" class="wb-slider" @update:model-value="onSlider">
            <JokiSliderControl class="wb-slider-control">
              <JokiSliderTrack class="wb-slider-track">
                <JokiSliderRange class="wb-slider-range" />
                <JokiSliderThumb :index="0" class="wb-slider-thumb" aria-label="Pointer threshold" />
              </JokiSliderTrack>
            </JokiSliderControl>
          </JokiSlider>
        </div>
      </div>
    </div>

    <div class="workbench-hud" aria-live="polite">
      <span class="hud-chip">skin: <strong>{{ skin }}</strong></span>
      <span class="hud-event">{{ lastEvent }}</span>
    </div>
  </section>
</template>
