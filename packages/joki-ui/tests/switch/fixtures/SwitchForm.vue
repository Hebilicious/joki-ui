<script setup lang="ts">
import { ref } from "vue";
import JokiSwitch from "../../../src/switch/JokiSwitch.vue";
import JokiSwitchThumb from "../../../src/switch/JokiSwitchThumb.vue";

const props = withDefaults(
  defineProps<{
    readonly initialWifi?: boolean;
    readonly initialAirplane?: boolean;
    readonly requireTerms?: boolean;
    readonly readonlyMode?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly cancelWifi?: boolean;
  }>(),
  {
    initialWifi: true,
    initialAirplane: false,
    requireTerms: false,
    readonlyMode: false,
    fieldsetDisabled: false,
    cancelWifi: false,
  },
);

const wifi = ref(props.initialWifi);
const fieldsetOff = ref(props.fieldsetDisabled);
const submitted = ref("");
const submitCount = ref(0);

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement)) return;
  const entries: string[] = [];
  for (const [key, val] of new FormData(form).entries()) {
    entries.push(`${key}=${String(val)}`);
  }
  submitted.value = entries.join("&");
  submitCount.value += 1;
}
</script>

<template>
  <form id="settings-form" @submit="onSubmit">
    <div>
      <label for="wifi-switch">Wi-Fi</label>
      <JokiSwitch
        id="wifi-switch"
        :model-value="wifi"
        name="wifi"
        class="switch-root"
        @update:model-value="(next) => { if (!props.cancelWifi) wifi = next; }"
      >
        <JokiSwitchThumb class="switch-thumb" />
      </JokiSwitch>
    </div>

    <label>
      <JokiSwitch name="airplane" :default-checked="props.initialAirplane">
        <JokiSwitchThumb class="switch-thumb" />
      </JokiSwitch>
      Airplane mode
    </label>

    <label>
      <JokiSwitch name="terms" value="yes" :required="props.requireTerms">
        <JokiSwitchThumb class="switch-thumb" />
      </JokiSwitch>
      Accept terms
    </label>

    <label>
      <JokiSwitch name="locked" :default-checked="true" disabled>
        <JokiSwitchThumb class="switch-thumb" />
      </JokiSwitch>
      Locked setting
    </label>

    <label>
      <JokiSwitch name="readonly-setting" :default-checked="true" :readonly="props.readonlyMode">
        <JokiSwitchThumb class="switch-thumb" />
      </JokiSwitch>
      Read-only setting
    </label>

    <fieldset :disabled="fieldsetOff">
      <legend>Shipping</legend>
      <label>
        <JokiSwitch name="gift" :default-checked="true">
          <JokiSwitchThumb class="switch-thumb" />
        </JokiSwitch>
        Gift wrap
      </label>
    </fieldset>

    <button type="submit">Save</button>
    <button type="reset">Reset</button>
  </form>

  <label>
    <JokiSwitch name="remote" value="enabled" form="settings-form">
      <JokiSwitchThumb class="switch-thumb" />
    </JokiSwitch>
    Remote sync
  </label>

  <button type="button" @click="wifi = !wifi">Toggle Wi-Fi externally</button>
  <button type="button" @click="fieldsetOff = !fieldsetOff">Toggle fieldset</button>
  <output data-testid="wifi-model">{{ String(wifi) }}</output>
  <output data-testid="submitted">{{ submitted }}</output>
  <output data-testid="submit-count">{{ String(submitCount) }}</output>
</template>
