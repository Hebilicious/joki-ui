<script setup lang="ts" vapor>
import { JokiButton } from "joki-ui";

function deployPreview(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 1200);
  });
}
</script>

<template>
  <section class="machine" aria-label="Live JokiButton XState machine">
    <div class="machine-head">
      <a href="/components/button/">
        <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />
        </svg>
        JokiButton
      </a>
      <span class="live">Live XState actor</span>
    </div>

    <div class="machine-stage">
      <JokiButton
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

      <div class="machine-graph" aria-hidden="true">
        <svg viewBox="0 0 400 132" fill="none" preserveAspectRatio="none">
          <g class="press-path">
            <path d="M68 50V40Q68 20 88 20H312Q332 20 332 40V45" />
            <path d="m327 40 5 6 5-6" />
          </g>
          <g class="settled-path">
            <path d="M332 82V92Q332 112 312 112H88Q68 112 68 92V87" />
            <path d="m63 92 5-6 5 6" />
          </g>
        </svg>
        <span class="event press-path">PRESS</span>
        <span class="event settled-path">SETTLED</span>
        <span class="state-node idle-node">idle</span>
        <span class="state-node pending-node">pending</span>
      </div>
    </div>

    <div class="machine-output">
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 6 6 6-6 6m9 0h7" /></svg>
      <span class="out-idle"><code>&lt;button type=<b>"button"</b>&gt;</code></span>
      <span class="out-pending"><code>data-pending</code><code>aria-busy=<b>"true"</b></code><code>aria-disabled=<b>"true"</b></code></span>
    </div>
  </section>
</template>
