<script setup lang="ts">
import { shallowRef } from "vue";
import JokiDialog from "../../../src/dialog/JokiDialog.vue";
import JokiDialogClose from "../../../src/dialog/JokiDialogClose.vue";
import JokiDialogContent from "../../../src/dialog/JokiDialogContent.vue";
import JokiDialogDescription from "../../../src/dialog/JokiDialogDescription.vue";
import JokiDialogTitle from "../../../src/dialog/JokiDialogTitle.vue";
import JokiDialogTrigger from "../../../src/dialog/JokiDialogTrigger.vue";
import SelectField from "../../select/fixtures/SelectField.vue";

const props = withDefaults(
  defineProps<{
    readonly dismissible?: boolean;
    /** Leaves the JokiDialogTrigger out, so only "Open from elsewhere" opens the dialog. */
    readonly withTrigger?: boolean;
    /** Puts `autofocus` on the Save button. */
    readonly autofocusSave?: boolean;
    /** Renders the dialog with text only, nothing focusable. */
    readonly textOnly?: boolean;
    readonly nested?: boolean;
    readonly withSelect?: boolean;
    /** Makes the page taller than the viewport, so it can scroll. */
    readonly tall?: boolean;
  }>(),
  { dismissible: true, withTrigger: true, autofocusSave: false, textOnly: false, nested: false, withSelect: false, tall: false },
);
const open = defineModel<boolean>("open", { default: false });
const region = shallowRef("calpheon");
const REGIONS = [
  { value: "balenos", label: "Balenos" },
  { value: "calpheon", label: "Calpheon" },
  { value: "mediah", label: "Mediah" },
];
</script>

<template>
  <div :class="{ tall: props.tall }">
    <JokiDialog v-model:open="open" :dismissible="props.dismissible">
      <JokiDialogTrigger v-if="props.withTrigger">Edit profile</JokiDialogTrigger>
      <JokiDialogContent class="dialog" has-title has-description>
        <JokiDialogTitle>Profile settings</JokiDialogTitle>
        <JokiDialogDescription>Change how others see you.</JokiDialogDescription>
        <template v-if="!props.textOnly">
          <label>Display name <input type="text" /></label>
          <SelectField v-if="props.withSelect" v-model="region" :options="REGIONS" label="Region" />
          <JokiDialog v-if="props.nested">
            <JokiDialogTrigger>Advanced</JokiDialogTrigger>
            <JokiDialogContent class="dialog">
              <JokiDialogTitle>Advanced settings</JokiDialogTitle>
              <button type="button">Reset</button>
            </JokiDialogContent>
          </JokiDialog>
          <button type="button" :autofocus="props.autofocusSave || undefined">Save</button>
          <JokiDialogClose>Cancel</JokiDialogClose>
        </template>
      </JokiDialogContent>
    </JokiDialog>
    <button type="button" @click="open = true">Open from elsewhere</button>
    <p data-testid="open-state">{{ open ? "open" : "closed" }}</p>
  </div>
</template>

<style scoped>
.tall {
  height: 300vh;
}

.dialog {
  width: 320px;
}
</style>
