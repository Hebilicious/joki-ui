<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiMenu, JokiMenuContent, JokiMenuItem, JokiMenuTrigger } from "joki-ui";

const clippedOpen = ref(true);
const topLayerOpen = ref(false);
const picked = ref("None yet");

const items = [
  "Inspect ARIA state",
  "Move to top layer",
  "Toggle keyboard roving",
  "Export clean Markdown",
];
</script>

<template>
  <section class="compare-band" aria-label="Clipping trap versus native top layer">
    <div class="compare-head">
      <div>
        <p class="section-eyebrow">WHY TOP LAYER MATTERS</p>
        <h2 class="section-title">No portal hacks. No z-index wars.</h2>
      </div>
      <p class="section-lead">
        Both cards below have <code>overflow: hidden; z-index: 1</code>. Click both menus to see the difference.
      </p>
    </div>

    <div class="compare-grid">
      <div class="compare-stage stage-clipped">
        <div class="stage-header">
          <span class="stage-tag tag-danger">STANDARD CSS · z-index: 9999</span>
          <span class="stage-status">CLIPPED BY ANCESTOR</span>
        </div>
        <div class="trap-card trap-danger">
          <div class="trap-bar">
            <span class="trap-label">Card (overflow: hidden)</span>
            <button
              type="button"
              class="jk-btn"
              :aria-expanded="clippedOpen"
              @click="clippedOpen = !clippedOpen"
            >
              {{ clippedOpen ? "Hide menu" : "Open menu" }} ▾
            </button>
          </div>
          <div v-if="clippedOpen" class="fake-clipped-menu" role="presentation">
            <div v-for="item in items" :key="item" class="fake-clipped-item">{{ item }}</div>
          </div>
          <div class="clip-scissors" aria-hidden="true">✂ clipped at container edge</div>
        </div>
      </div>

      <div class="compare-stage stage-toplayer">
        <div class="stage-header">
          <span class="stage-tag tag-jade">JOKI-UI · NATIVE TOP LAYER</span>
          <span class="stage-status">ESCAPES CLEANLY · {{ picked }}</span>
        </div>
        <div class="trap-card trap-jade">
          <div class="trap-bar">
            <span class="trap-label">Card (overflow: hidden)</span>
            <JokiMenu v-model:open="topLayerOpen" :placement="{ side: 'bottom', align: 'end', offset: 6 }">
              <JokiMenuTrigger class="jk-btn jk-btn-primary">
                {{ topLayerOpen ? "Menu open" : "Open JokiMenu" }} ▾
              </JokiMenuTrigger>
              <JokiMenuContent class="jk-panel" aria-label="Top layer menu">
                <JokiMenuItem v-for="item in items" :key="item" class="jk-item" @select="picked = item">
                  {{ item }}
                </JokiMenuItem>
              </JokiMenuContent>
            </JokiMenu>
          </div>
          <p class="trap-note">
            Promoted via <code>popover="manual"</code> and positioned with CSS anchor positioning or viewport-clamped geometry.
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
