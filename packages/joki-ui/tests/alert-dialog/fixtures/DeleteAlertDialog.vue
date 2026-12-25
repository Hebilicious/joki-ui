<script setup lang="ts">
import { useTemplateRef } from "vue";
import JokiAlertDialog from "../../../src/alert-dialog/JokiAlertDialog.vue";
import JokiAlertDialogClose from "../../../src/alert-dialog/JokiAlertDialogClose.vue";
import JokiAlertDialogContent from "../../../src/alert-dialog/JokiAlertDialogContent.vue";
import JokiAlertDialogDescription from "../../../src/alert-dialog/JokiAlertDialogDescription.vue";
import JokiAlertDialogTitle from "../../../src/alert-dialog/JokiAlertDialogTitle.vue";
import JokiAlertDialogTrigger from "../../../src/alert-dialog/JokiAlertDialogTrigger.vue";
import JokiDialog from "../../../src/dialog/JokiDialog.vue";
import JokiDialogClose from "../../../src/dialog/JokiDialogClose.vue";
import JokiDialogContent from "../../../src/dialog/JokiDialogContent.vue";
import JokiDialogTitle from "../../../src/dialog/JokiDialogTitle.vue";
import JokiDialogTrigger from "../../../src/dialog/JokiDialogTrigger.vue";

const props = withDefaults(
  defineProps<{
    readonly dismissible?: boolean;
    readonly withTrigger?: boolean;
    readonly autofocusConfirm?: boolean;
    readonly disableCancel?: boolean;
    readonly disableCancelFieldset?: boolean;
    readonly withoutClose?: boolean;
    readonly textOnly?: boolean;
    readonly nestedInDialog?: boolean;
  }>(),
  {
    dismissible: true,
    withTrigger: true,
    autofocusConfirm: false,
    disableCancel: false,
    disableCancelFieldset: false,
    withoutClose: false,
    textOnly: false,
    nestedInDialog: false,
  },
);

const open = defineModel<boolean>("open", { default: false });
const outerOpen = defineModel<boolean>("outerOpen", { default: false });
const triggerRef = useTemplateRef<InstanceType<typeof JokiAlertDialogTrigger>>("trigger");
</script>

<template>
  <div>
    <JokiDialog v-if="props.nestedInDialog" v-model:open="outerOpen">
      <JokiDialogTrigger>Project settings</JokiDialogTrigger>
      <JokiDialogContent class="dialog" has-title>
        <JokiDialogTitle>Project settings</JokiDialogTitle>
        <JokiAlertDialog v-model:open="open" :dismissible="props.dismissible">
          <JokiAlertDialogTrigger>Delete project</JokiAlertDialogTrigger>
          <JokiAlertDialogContent class="dialog" has-title has-description>
            <JokiAlertDialogTitle>Delete project?</JokiAlertDialogTitle>
            <JokiAlertDialogDescription>This permanently removes the project.</JokiAlertDialogDescription>
            <button type="button">Delete now</button>
            <JokiAlertDialogClose>Cancel</JokiAlertDialogClose>
          </JokiAlertDialogContent>
        </JokiAlertDialog>
        <JokiDialogClose>Done</JokiDialogClose>
      </JokiDialogContent>
    </JokiDialog>

    <JokiAlertDialog v-else v-model:open="open" :dismissible="props.dismissible">
      <JokiAlertDialogTrigger v-if="props.withTrigger" ref="trigger" class="delete-trigger">
        Delete project
      </JokiAlertDialogTrigger>
      <JokiAlertDialogContent class="dialog" has-title has-description>
        <JokiAlertDialogTitle>Delete project?</JokiAlertDialogTitle>
        <JokiAlertDialogDescription>This permanently removes the project.</JokiAlertDialogDescription>
        <template v-if="!props.textOnly">
          <label>Confirm name <input type="text" /></label>
          <button type="button">Erase logs</button>
          <template v-if="!props.withoutClose">
            <fieldset :disabled="props.disableCancelFieldset || undefined">
              <JokiAlertDialogClose :disabled="props.disableCancel || undefined">Cancel</JokiAlertDialogClose>
            </fieldset>
            <JokiAlertDialogClose :autofocus="props.autofocusConfirm || undefined">Confirm delete</JokiAlertDialogClose>
          </template>
        </template>
      </JokiAlertDialogContent>
    </JokiAlertDialog>

    <button type="button" @click="open = true">Open from elsewhere</button>
    <button v-if="props.withTrigger && !props.nestedInDialog" type="button" @click="triggerRef?.focus()">
      Focus trigger
    </button>
    <p data-testid="open-state">{{ open ? "open" : "closed" }}</p>
  </div>
</template>

<style scoped>
.dialog {
  width: 320px;
}
</style>
