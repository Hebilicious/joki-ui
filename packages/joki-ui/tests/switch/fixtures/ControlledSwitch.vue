<script setup lang="ts">
import { ref } from "vue";
import JokiSwitch from "../../../src/switch/JokiSwitch.vue";
import JokiSwitchThumb from "../../../src/switch/JokiSwitchThumb.vue";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly readonly?: boolean;
  }>(),
  { disabled: false, readonly: false },
);

const model = defineModel<boolean>({ default: false });
const submitCount = ref(0);

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  submitCount.value += 1;
}
</script>

<template>
  <form @submit="onSubmit">
    <label for="mbt-switch">Notifications</label>
    <JokiSwitch
      id="mbt-switch"
      v-model="model"
      name="notifications"
      value="yes"
      :disabled="props.disabled"
      :readonly="props.readonly"
    >
      <JokiSwitchThumb class="thumb" />
    </JokiSwitch>
    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
  </form>
  <output data-testid="submits">{{ String(submitCount) }}</output>
</template>
