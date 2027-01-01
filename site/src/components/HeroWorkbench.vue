<script setup lang="ts" vapor>
import { useActorRef, useSelector } from "@xstate/vue";
import { JokiSwitch, JokiSwitchThumb } from "joki-ui";
import { setup, types } from "xstate";

const notifications = setup({
  schemas: { events: { CHECK: types<{}>(), UNCHECK: types<{}>() } },
}).createMachine({
  id: "notifications",
  initial: "checked",
  states: {
    checked: { on: { UNCHECK: { target: "unchecked" } } },
    unchecked: { on: { CHECK: { target: "checked" } } },
  },
});

const actor = useActorRef(notifications);
const checked = useSelector(actor, (state) => state.matches("checked"));
function setChecked(value: boolean) {
  actor.send({ type: value ? "CHECK" : "UNCHECK" });
}
</script>

<template>
  <section class="machine" aria-label="Live XState machine controlling a JokiSwitch">
    <div class="machine-head">
      <a href="/components/switch/">
        <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />
        </svg>
        JokiSwitch
      </a>
      <span class="live">Live example</span>
    </div>

    <div class="machine-stage">
      <label class="machine-control">
        <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 9a7 7 0 1 1 14 0c0 5 2 5 2 8H3c0-3 2-3 2-8Zm5 11a2.5 2.5 0 0 0 4 0" />
        </svg>
        Notifications
        <JokiSwitch :model-value="checked" class="jk-switch" aria-label="Notifications" @update:model-value="setChecked">
          <JokiSwitchThumb class="jk-switch-thumb" />
        </JokiSwitch>
      </label>
      <div class="machine-graph" aria-hidden="true">
        <svg viewBox="0 0 400 132" fill="none" preserveAspectRatio="none">
          <g class="check-path">
            <path d="M68 50V40Q68 20 88 20H312Q332 20 332 40V45" />
            <path d="m327 40 5 6 5-6" />
          </g>
          <g class="uncheck-path">
            <path d="M332 82V92Q332 112 312 112H88Q68 112 68 92V87" />
            <path d="m63 92 5-6 5 6" />
          </g>
        </svg>
        <span class="event check-path">CHECK</span>
        <span class="event uncheck-path">UNCHECK</span>
        <span class="state-node" :class="{ current: !checked }">unchecked</span>
        <span class="state-node" :class="{ current: checked }">checked</span>
      </div>
    </div>

    <div class="machine-output">
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 6 6 6-6 6m9 0h7" /></svg>
      <code>data-state=<b>"{{ checked ? "checked" : "unchecked" }}"</b></code>
      <code>aria-checked=<b>"{{ checked }}"</b></code>
    </div>
  </section>
</template>
