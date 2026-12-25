<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiFileInput,
  JokiFileInputDropzone,
  JokiFileInputItem,
  JokiFileInputItemRemove,
  JokiFileInputList,
  JokiFileInputTrigger,
  type FileInputChange,
  type FileInputValueChangeDetails,
  type FileRejection,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly fieldDisabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly multiple?: boolean;
    readonly maxFiles?: number | undefined;
    readonly maxSize?: number | undefined;
    readonly minSize?: number | undefined;
    readonly accept?: string | readonly string[] | undefined;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly controlled?: boolean;
    readonly ignoreRemovals?: boolean;
    readonly cancelChanges?: boolean;
    readonly pageDropzone?: boolean;
    readonly defaultValue?: readonly File[] | undefined;
    readonly validate?: ((file: File, batch: { readonly accepted: readonly File[] }) => string | null | undefined) | undefined;
    readonly announcement?: ((change: FileInputChange) => string | null | undefined) | undefined;
  }>(),
  {
    disabled: false,
    fieldDisabled: false,
    fieldsetDisabled: false,
    multiple: true,
    maxFiles: 3,
    maxSize: 1000,
    minSize: 1,
    accept: "image/*,.pdf",
    required: false,
    name: "attachments",
    controlled: false,
    ignoreRemovals: false,
    cancelChanges: false,
    pageDropzone: false,
    defaultValue: undefined,
    validate: undefined,
    announcement: undefined,
  },
);

const controlledFiles = shallowRef<File[]>([]);
const lastAction = shallowRef("");
const actionCount = shallowRef(0);
const lastRejected = shallowRef("");
const submitted = shallowRef("");
const formRef = useTemplateRef<HTMLFormElement>("form");
const attachmentsRef = useTemplateRef<InstanceType<typeof JokiFileInput>>("attachments");
const noteRef = useTemplateRef<HTMLTextAreaElement>("note");

function formatAction(prefix: string, details: FileInputValueChangeDetails): string {
  const added = details.added.map((f) => f.name);
  const removed = details.removed.map((f) => `-${f.name}`);
  const left = [...added, ...removed].join(",");
  const right = details.rejected.map((r) => `${r.file.name}(${r.reasons.join("+")})`).join(",");
  return `${prefix}:${details.reason}:${left}|${right}`;
}

function onAttachmentsChange(next: File[], details: FileInputValueChangeDetails): void {
  lastAction.value = formatAction("attachments", details);
  actionCount.value += 1;
  if (props.cancelChanges) {
    details.cancel();
    return;
  }
  if (props.controlled) {
    if (props.ignoreRemovals && details.reason === "remove-press") return;
    controlledFiles.value = next;
  }
}

function onAttachmentsReject(rejected: FileRejection[], details: { readonly reason: string }): void {
  lastRejected.value = `${details.reason}:${rejected.map((r) => `${r.file.name}(${r.reasons.join("+")})`).join(",")}`;
  if (!lastAction.value.includes("|") || actionCount.value === 0) {
    lastAction.value = `attachments:${details.reason}:|${rejected.map((r) => `${r.file.name}(${r.reasons.join("+")})`).join(",")}`;
  } else if (details.reason && lastAction.value.endsWith("|") && rejected.length > 0) {
    lastAction.value = `attachments:${details.reason}:|${rejected.map((r) => `${r.file.name}(${r.reasons.join("+")})`).join(",")}`;
  }
}

function onAvatarChange(_next: File[], details: FileInputValueChangeDetails): void {
  lastAction.value = formatAction("avatar", details);
  actionCount.value += 1;
}

function onAvatarReject(rejected: FileRejection[], details: { readonly reason: string }): void {
  lastAction.value = `avatar:${details.reason}:|${rejected.map((r) => `${r.file.name}(${r.reasons.join("+")})`).join(",")}`;
}

function onFolderChange(_next: File[], details: FileInputValueChangeDetails): void {
  lastAction.value = formatAction("folder", details);
  actionCount.value += 1;
}

function onPageChange(_next: File[], details: FileInputValueChangeDetails): void {
  lastAction.value = formatAction("page", details);
  actionCount.value += 1;
}

function onSubmit(event: Event): void {
  event.preventDefault();
  const form = formRef.value;
  if (form === null) return;
  const entries = [...new FormData(form).entries()].map(([k, v]) =>
    v instanceof File ? `${k}=${v.name}` : `${k}=${v}`,
  );
  submitted.value = entries.join("&");
}

function resetLastAction(): void {
  lastAction.value = "";
}

function addImperativeFile(): void {
  try {
    attachmentsRef.value?.addFiles([new File(["x".repeat(10)], "a.png", { type: "image/png" })]);
  } catch {
    lastAction.value = "caught-announcement-error";
  }
}

defineExpose({
  attachments: attachmentsRef,
  controlledFiles,
  resetLastAction,
});
</script>

<template>
  <div>
    <button type="button">Before</button>
    <form ref="form" aria-label="Message" @submit="onSubmit">
      <fieldset :disabled="props.fieldsetDisabled">
        <JokiField :disabled="props.fieldDisabled">
          <JokiFieldLabel>Attachments</JokiFieldLabel>
          <JokiFileInput
            ref="attachments"
            data-testid="attachments-root"
            :model-value="props.controlled ? controlledFiles : undefined"
            :default-value="props.defaultValue"
            :name="props.name"
            :accept="props.accept"
            :multiple="props.multiple"
            :max-files="props.maxFiles"
            :max-size="props.maxSize"
            :min-size="props.minSize"
            :required="props.required"
            :disabled="props.disabled"
            :validate="props.validate"
            :announcement="props.announcement"
            @value-change="onAttachmentsChange"
            @reject="onAttachmentsReject"
          >
            <template #default="{ value }">
              <JokiFileInputDropzone
                role="group"
                aria-label="Attachments drop zone"
                :paste-target="() => noteRef"
              >
                <template #default="{ dragging }">
                  <span>{{ dragging ? "Release to add" : "Drop files here" }}</span>
                  <JokiFileInputTrigger>Browse files</JokiFileInputTrigger>
                </template>
              </JokiFileInputDropzone>
              <JokiFileInputList aria-label="Attached files">
                <JokiFileInputItem v-for="(file, index) in value" :key="`${file.name}-${index}`" :file="file">
                  <span>{{ file.name }}</span>
                  <JokiFileInputItemRemove>×</JokiFileInputItemRemove>
                </JokiFileInputItem>
              </JokiFileInputList>
            </template>
          </JokiFileInput>
          <JokiFieldDescription>Images or PDFs, up to 1 KB.</JokiFieldDescription>
          <JokiFieldError data-testid="field-error">Add at least one file.</JokiFieldError>
        </JokiField>

        <label>
          Note
          <textarea ref="note" name="note" />
        </label>
      </fieldset>
      <button type="submit">Send</button>
      <button type="reset">Reset</button>
    </form>

    <JokiFileInput
      data-testid="avatar-root"
      accept="image/*"
      capture="user"
      @value-change="onAvatarChange"
      @reject="onAvatarReject"
    >
      <JokiFileInputTrigger>Upload avatar</JokiFileInputTrigger>
    </JokiFileInput>

    <JokiFileInput data-testid="folder-root" directory @value-change="onFolderChange">
      <JokiFileInputTrigger>Upload folder</JokiFileInputTrigger>
    </JokiFileInput>

    <JokiFileInput v-if="props.pageDropzone" data-testid="page-root" multiple @value-change="onPageChange">
      <JokiFileInputDropzone v-slot="{ dragging }" target="document" role="group" aria-label="Drop anywhere">
        <span :hidden="!dragging">Drop to attach</span>
      </JokiFileInputDropzone>
    </JokiFileInput>

    <button type="button" @click="addImperativeFile">Add imperative</button>
    <button type="button">After</button>
    <output role="status" aria-label="Last action">{{ lastAction }}</output>
    <output role="status" aria-label="Actions">{{ actionCount }}</output>
    <output role="status" aria-label="Last rejected">{{ lastRejected }}</output>
    <output role="status" aria-label="Submitted">{{ submitted }}</output>
  </div>
</template>
