<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import { JokiButton } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly mode?:
      | "full"
      | "pattern-native"
      | "pattern-div"
      | "pattern-focusable-disabled"
      | "fieldset"
      | "ssr";
    readonly pendingAnnouncement?: string | undefined;
    readonly fieldsetDisabled?: boolean;
    readonly syncThrow?: boolean;
  }>(),
  {
    mode: "full",
    pendingAnnouncement: undefined,
    fieldsetDisabled: false,
    syncThrow: false,
  },
);

const lastAction = shallowRef("");
const submissions = shallowRef(0);
const actionRuns = shallowRef(0);
const divClicks = shallowRef(0);
const linkClicks = shallowRef(0);

let resolvePublish: (() => void) | undefined;
let rejectPublish: ((reason?: unknown) => void) | undefined;

const saveRef = useTemplateRef<{ focus: () => void }>("saveRef");

function onSave(): void {
  lastAction.value = "save";
  actionRuns.value += 1;
}

function onSubmit(): void {
  submissions.value += 1;
}

function onReset(): void {
  submissions.value = 0;
}

function onPublish(): Promise<void> | void {
  actionRuns.value += 1;
  if (props.syncThrow) {
    throw new Error("sync failure");
  }
  lastAction.value = "publishing";
  return new Promise<void>((resolve, reject) => {
    resolvePublish = () => {
      lastAction.value = "published";
      resolve();
    };
    rejectPublish = (reason) => {
      reject(reason);
    };
  });
}

function finishPublishing(): void {
  resolvePublish?.();
  resolvePublish = undefined;
  rejectPublish = undefined;
}

function failPublishing(): void {
  rejectPublish?.(new Error("publish failed"));
  resolvePublish = undefined;
  rejectPublish = undefined;
}

defineExpose({
  focusSave: () => saveRef.value?.focus(),
});
</script>

<template>
  <div v-if="props.mode === 'pattern-native'">
    <JokiButton @click="onSave">Save</JokiButton>
  </div>

  <div v-else-if="props.mode === 'pattern-div'">
    <JokiButton as="div" @click="divClicks++">Custom button</JokiButton>
  </div>

  <div v-else-if="props.mode === 'pattern-focusable-disabled'">
    <JokiButton disabled focusable-when-disabled @click="onSave">Archive</JokiButton>
  </div>

  <div v-else-if="props.mode === 'fieldset'">
    <form @submit.prevent="onSubmit">
      <fieldset :disabled="props.fieldsetDisabled">
        <JokiButton @click="onSave">Fieldset action</JokiButton>
        <JokiButton focusable-when-disabled @click="onSave">Focusable fieldset action</JokiButton>
      </fieldset>
    </form>
    <output data-testid="last-action">{{ lastAction }}</output>
  </div>

  <div v-else-if="props.mode === 'ssr'">
    <JokiButton>Default</JokiButton>
    <JokiButton type="submit">Submit</JokiButton>
    <JokiButton disabled>Disabled</JokiButton>
    <JokiButton disabled focusable-when-disabled>Soft disabled</JokiButton>
    <JokiButton as="a" href="#docs">Docs</JokiButton>
    <JokiButton as="a" href="#locked" disabled>Locked link</JokiButton>
    <JokiButton as="div" @click="divClicks++">Div button</JokiButton>
    <JokiButton as="a" @click="onSave">Anchor button</JokiButton>
    <output data-testid="div-clicks">{{ divClicks }}</output>
    <output data-testid="last-action">{{ lastAction }}</output>
  </div>

  <div v-else>
    <button type="button">Before</button>

    <form @submit.prevent="onSubmit" @reset="onReset">
      <label>
        Name
        <input type="text" value="Ada" />
      </label>
      <JokiButton ref="saveRef" @click="onSave">Save</JokiButton>
      <JokiButton type="submit">Submit</JokiButton>
      <JokiButton type="submit" @click="onPublish">Submit async</JokiButton>
      <JokiButton type="reset">Reset</JokiButton>
      <JokiButton type="submit" disabled focusable-when-disabled @click="onSave">Archive</JokiButton>
      <JokiButton disabled @click="onSave">Delete</JokiButton>
    </form>

    <JokiButton
      v-slot="{ disabled, pending, error }"
      :pending-announcement="props.pendingAnnouncement"
      @click="onPublish"
    >
      Publish
      <span data-testid="publish-slot-state">{{
        JSON.stringify({ disabled, pending, error: error instanceof Error ? error.message : String(error ?? "") })
      }}</span>
    </JokiButton>
    <button type="button" @click="finishPublishing">Finish publishing</button>
    <button type="button" @click="failPublishing">Fail publishing</button>

    <JokiButton as="a" href="#docs" @click="linkClicks++">Docs</JokiButton>
    <JokiButton as="a" href="#disabled-link" disabled focusable-when-disabled @click="linkClicks++">
      Disabled link
    </JokiButton>
    <JokiButton as="a" href="#hard-disabled-link" disabled @click="linkClicks++">Hard disabled link</JokiButton>
    <JokiButton as="div" @click="divClicks++">Div action</JokiButton>
    <JokiButton as="div" disabled @click="divClicks++">Disabled div</JokiButton>
    <JokiButton as="div" disabled focusable-when-disabled @click="divClicks++">Focusable disabled div</JokiButton>
    <JokiButton as="a" @click="divClicks++">Hrefless anchor</JokiButton>

    <button type="button">After</button>

    <output data-testid="last-action">{{ lastAction }}</output>
    <output data-testid="action-runs">{{ actionRuns }}</output>
    <output data-testid="div-clicks">{{ divClicks }}</output>
    <output data-testid="link-clicks">{{ linkClicks }}</output>
    <output role="status" aria-label="Submissions">{{ submissions }}</output>
  </div>
</template>
