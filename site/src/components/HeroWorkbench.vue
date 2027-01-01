<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import {
  JokiButton,
  JokiDialog,
  JokiDialogClose,
  JokiDialogContent,
  JokiDialogDescription,
  JokiDialogTitle,
  JokiDialogTrigger,
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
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
  JokiTooltip,
  JokiTooltipContent,
  JokiTooltipTrigger,
} from "joki-ui";

type DemoId = "button" | "popover" | "dialog" | "slider" | "tooltip";

interface MachineDemoOption {
  readonly value: DemoId;
  readonly label: string;
  readonly hint: string;
  readonly href: string;
  readonly restState: string;
  readonly activeState: string;
  readonly forwardEvent: string;
  readonly backEvent: string;
}

const machineOptions: readonly MachineDemoOption[] = [
  {
    value: "button",
    label: "JokiButton",
    hint: "Async action & live announce",
    href: "/components/button/",
    restState: "idle",
    activeState: "pending",
    forwardEvent: "PRESS",
    backEvent: "SETTLED",
  },
  {
    value: "popover",
    label: "JokiPopover",
    hint: "Top-layer focus & anchor",
    href: "/components/popover/",
    restState: "closed",
    activeState: "open",
    forwardEvent: "OPEN",
    backEvent: "CLOSE",
  },
  {
    value: "dialog",
    label: "JokiDialog",
    hint: "Native <dialog> modal",
    href: "/components/dialog/",
    restState: "closed",
    activeState: "open",
    forwardEvent: "OPEN",
    backEvent: "CANCEL",
  },
  {
    value: "slider",
    label: "JokiSlider",
    hint: "Pointer drag & step keys",
    href: "/components/slider/",
    restState: "idle",
    activeState: "dragging",
    forwardEvent: "START_PRESS",
    backEvent: "END_DRAG",
  },
  {
    value: "tooltip",
    label: "JokiTooltip",
    hint: "Hover intent & press guard",
    href: "/components/tooltip/",
    restState: "closed",
    activeState: "open",
    forwardEvent: "HOVER",
    backEvent: "LEAVE",
  },
];

const selected = ref<DemoId>("button");
const sliderValue = ref<number>(64);
const current = computed(() => machineOptions.find((item) => item.value === selected.value) ?? machineOptions[0]!);

function deployPreview(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 1200);
  });
}
</script>

<template>
  <section class="machine" :aria-label="`Live ${current.label} XState machine`">
    <div class="machine-head">
      <JokiSelect
        v-model="selected"
        :options="machineOptions"
        :placement="{ side: 'bottom', align: 'start', offset: 6 }"
      >
        <JokiSelectTrigger class="machine-picker" aria-label="Choose component state machine">
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />
          </svg>
          <span>{{ current.label }}</span>
          <svg class="machine-picker-chevron" viewBox="0 0 16 16" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </JokiSelectTrigger>
        <JokiSelectContent class="jk-panel machine-picker-menu">
          <JokiSelectList aria-label="Components with XState machines">
            <JokiSelectOption
              v-for="(opt, index) in machineOptions"
              :key="opt.value"
              :index="index"
              class="jk-item machine-picker-option"
            >
              <span class="machine-picker-copy">
                <strong>{{ opt.label }}</strong>
                <small>{{ opt.hint }}</small>
              </span>
              <span v-if="opt.value === selected" class="machine-picker-check" aria-hidden="true">✓</span>
            </JokiSelectOption>
          </JokiSelectList>
        </JokiSelectContent>
      </JokiSelect>

      <div class="machine-head-meta">
        <span class="live">Live XState actor</span>
        <a :href="current.href" class="machine-docs-link" :aria-label="`${current.label} documentation`">
          Docs <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>

    <div class="machine-stage">
      <div class="machine-demo-slot">
        <JokiButton
          v-if="selected === 'button'"
          class="machine-control"
          pending-announcement="Deploying preview"
          @click="deployPreview"
          v-slot="{ pending }"
        >
          <svg v-if="!pending" class="glyph" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
          <svg v-else class="glyph machine-spin" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span>{{ pending ? "Deploying… (clicks ignored)" : "Deploy preview" }}</span>
        </JokiButton>

        <JokiPopover v-else-if="selected === 'popover'" :placement="{ side: 'top', align: 'center', offset: 8 }">
          <JokiPopoverTrigger class="machine-control">
            <span>Toggle popover</span>
            <svg class="machine-picker-chevron" viewBox="0 0 16 16" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </JokiPopoverTrigger>
          <JokiPopoverContent class="jk-panel machine-popover" aria-label="Popover state preview">
            <p class="machine-popover-title">Top-layer popover</p>
            <p class="machine-popover-body">Focuses inside on open, restores to the trigger on Escape or outside press.</p>
          </JokiPopoverContent>
        </JokiPopover>

        <JokiDialog v-else-if="selected === 'dialog'">
          <JokiDialogTrigger class="machine-control">
            <span>Open modal dialog</span>
            <span aria-hidden="true">↗</span>
          </JokiDialogTrigger>
          <JokiDialogContent class="jk-dialog" has-title has-description>
            <JokiDialogTitle class="jk-dialog-title">Native top-layer dialog</JokiDialogTitle>
            <JokiDialogDescription class="jk-dialog-desc">
              <code>dialogMachine</code> tracks backdrop press-and-click, native <code>cancel</code>, and focus restoration.
            </JokiDialogDescription>
            <div class="jk-dialog-actions">
              <JokiDialogClose class="jk-btn jk-btn-primary">Close dialog</JokiDialogClose>
            </div>
          </JokiDialogContent>
        </JokiDialog>

        <JokiSlider
          v-else-if="selected === 'slider'"
          v-model="sliderValue"
          :min="0"
          :max="100"
          class="machine-slider"
        >
          <div class="machine-slider-head">
            <span>Drag thumb</span>
            <code>{{ sliderValue }}%</code>
          </div>
          <JokiSliderControl class="jk-slider-control">
            <JokiSliderTrack class="jk-slider-track">
              <JokiSliderRange class="jk-slider-range" />
              <JokiSliderThumb class="jk-slider-thumb" aria-label="Demo level" />
            </JokiSliderTrack>
          </JokiSliderControl>
        </JokiSlider>

        <JokiTooltip v-else :open-delay="120" :close-delay="120">
          <JokiTooltipTrigger class="machine-control">
            <span>Hover or focus me</span>
          </JokiTooltipTrigger>
          <JokiTooltipContent class="jk-tooltip">
            Hover intent + press suppression in the top layer
          </JokiTooltipContent>
        </JokiTooltip>
      </div>

      <div class="machine-graph" aria-hidden="true">
        <svg viewBox="0 0 400 132" fill="none" preserveAspectRatio="none">
          <g class="forward-path">
            <path d="M68 50V40Q68 20 88 20H312Q332 20 332 40V45" />
            <path d="m327 40 5 6 5-6" />
          </g>
          <g class="back-path">
            <path d="M332 82V92Q332 112 312 112H88Q68 112 68 92V87" />
            <path d="m63 92 5-6 5 6" />
          </g>
        </svg>
        <span class="event forward-path">{{ current.forwardEvent }}</span>
        <span class="event back-path">{{ current.backEvent }}</span>
        <span class="state-node rest-node">{{ current.restState }}</span>
        <span class="state-node active-node">{{ current.activeState }}</span>
      </div>
    </div>

    <div class="machine-output">
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 6 6 6-6 6m9 0h7" /></svg>

      <template v-if="selected === 'button'">
        <span class="out-rest"><code>&lt;button type=<b>"button"</b>&gt;</code></span>
        <span class="out-active"><code>data-pending</code><code>aria-busy=<b>"true"</b></code><code>aria-disabled=<b>"true"</b></code></span>
      </template>

      <template v-else-if="selected === 'popover'">
        <span class="out-rest"><code>data-state=<b>"closed"</b></code><code>aria-expanded=<b>"false"</b></code></span>
        <span class="out-active"><code>data-state=<b>"open"</b></code><code>aria-expanded=<b>"true"</b></code></span>
      </template>

      <template v-else-if="selected === 'dialog'">
        <span class="out-rest"><code>&lt;dialog data-state=<b>"closed"</b>&gt;</code></span>
        <span class="out-active"><code>data-state=<b>"open"</b></code><code>open</code><code>:modal</code></span>
      </template>

      <template v-else-if="selected === 'slider'">
        <span class="out-rest"><code>data-orientation=<b>"horizontal"</b></code><code>aria-valuenow=<b>"{{ sliderValue }}"</b></code></span>
        <span class="out-active"><code>data-dragging</code><code>aria-valuenow=<b>"{{ sliderValue }}"</b></code></span>
      </template>

      <template v-else>
        <span class="out-rest"><code>data-state=<b>"closed"</b></code></span>
        <span class="out-active"><code>data-state=<b>"open"</b></code><code>role=<b>"tooltip"</b></code></span>
      </template>
    </div>
  </section>
</template>
