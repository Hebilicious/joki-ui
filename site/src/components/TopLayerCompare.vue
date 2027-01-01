<script setup lang="ts" vapor>
import {
  JokiDialog,
  JokiDialogClose,
  JokiDialogContent,
  JokiDialogDescription,
  JokiDialogTitle,
  JokiDialogTrigger,
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
} from "joki-ui";
</script>

<template>
  <section class="layer-lab home-section">
    <div>
      <p class="eyebrow">Native top layer</p>
      <h2>Go beyond the container.</h2>
      <p>
        Both triggers sit inside a clipped box. Open the popover to see CSS Anchor Positioning in action,
        or open a native <code>&lt;dialog&gt;</code> and press <kbd>Esc</kbd> to return focus.
      </p>
      <a class="text-link" href="/docs/placement/">Explore placement <span aria-hidden="true">→</span></a>
    </div>

    <div class="layer-canvas">
      <div class="layer-clip">
        <code>overflow: hidden</code>
        <div class="jk-row">
          <JokiPopover :placement="{ strategy: 'css', side: 'bottom', offset: 10 }">
            <JokiPopoverTrigger class="jk-btn jk-btn-primary">
              Popover
              <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </JokiPopoverTrigger>
            <JokiPopoverContent class="jk-panel layer-panel" aria-label="Anchored popover">
              <strong>Above the clipping edge</strong>
              <p>Inspect this panel. It still lives inside the box, anchored to its trigger.</p>
              <code>popover="manual"</code>
            </JokiPopoverContent>
          </JokiPopover>
          <JokiDialog>
            <JokiDialogTrigger class="jk-btn">
              Dialog
              <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" /></svg>
            </JokiDialogTrigger>
            <JokiDialogContent class="jk-dialog" has-title has-description>
              <JokiDialogTitle class="jk-dialog-title">A native modal</JokiDialogTitle>
              <JokiDialogDescription class="jk-dialog-desc">
                The browser keeps focus here and makes the rest of the page inert until you dismiss the dialog.
              </JokiDialogDescription>
              <JokiDialogClose class="jk-btn jk-btn-primary">Close dialog</JokiDialogClose>
            </JokiDialogContent>
          </JokiDialog>
        </div>
      </div>
      <code>z-index: 1</code>
    </div>
  </section>
</template>
