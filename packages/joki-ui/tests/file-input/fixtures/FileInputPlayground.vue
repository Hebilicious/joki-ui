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
  type FileValidator,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly fieldDisabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly multiple?: boolean;
    readonly maxFiles?: number | undefined;
    readonly required?: boolean;
    readonly controlled?: boolean;
    readonly ignoreRemovals?: boolean;
    readonly cancelChanges?: boolean;
    readonly pageDropzone?: boolean;
    readonly validate?: FileValidator | undefined;
    readonly announcement?: ((change: FileInputChange) => string | null | undefined) | undefined;
  }>(),
  {
    disabled: false,
    fieldDisabled: false,
    fieldsetDisabled: false,
    multiple: true,
    maxFiles: 3,
    required: false,
    controlled: false,
    ignoreRemovals: false,
    cancelChanges: false,
    pageDropzone: false,
    validate: undefined,
    announcement: undefined,
  },
);

const controlledFiles = shallowRef<File[]>([]);
const lastAction = shallowRef("");
const actionCount = shallowRef(0);
const submitted = shallowRef("");
const formRef = useTemplateRef<HTMLFormElement>("form");
const attachmentsRef = useTemplateRef<InstanceType<typeof JokiFileInput>>("attachments");
const noteRef = useTemplateRef<HTMLTextAreaElement>("note");

function formatRejections(rejected: readonly FileRejection[]): string {
  return rejected.map((r) => `${r.file.name}(${r.reasons.join("+")})`).join(",");
}

function formatAction(prefix: string, details: FileInputValueChangeDetails): string {
  const left = [...details.added.map((f) => f.name), ...details.removed.map((f) => `-${f.name}`)].join(",");
  return `${prefix}:${details.reason}:${left}|${formatRejections(details.rejected)}`;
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
  if (actionCount.value === 0 || lastAction.value.endsWith("|")) {
    lastAction.value = `attachments:${details.reason}:|${formatRejections(rejected)}`;
  }
}

function onAvatarChange(_next: File[], details: FileInputValueChangeDetails): void {
  lastAction.value = formatAction("avatar", details);
  actionCount.value += 1;
}

function onAvatarReject(rejected: FileRejection[], details: { readonly reason: string }): void {
  lastAction.value = `avatar:${details.reason}:|${formatRejections(rejected)}`;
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

function addImperativeFile(): void {
  try {
    attachmentsRef.value?.addFiles([new File(["x".repeat(10)], "a.png", { type: "image/png" })]);
  } catch {
    lastAction.value = "caught-announcement-error";
  }
}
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
            name="attachments"
            accept="image/*,.pdf"
            :multiple="props.multiple"
            :max-files="props.maxFiles"
            :max-size="1000"
            :min-size="1"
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

    <JokiFileInput data-testid="folder-root" directory>
      <JokiFileInputTrigger>Upload folder</JokiFileInputTrigger>
    </JokiFileInput>

    <JokiFileInput v-if="props.pageDropzone" data-testid="page-root" multiple @value-change="onPageChange">
      <JokiFileInputDropzone v-slot="{ dragging }" target="document" role="group" aria-label="Drop anywhere">
        <span :hidden="!dragging">Drop to attach</span>
      </JokiFileInputDropzone>
    </JokiFileInput>

    <button type="button" @click="addImperativeFile">Add imperative</button>
    <output role="status" aria-label="Last action">{{ lastAction }}</output>
    <output role="status" aria-label="Actions">{{ actionCount }}</output>
    <output role="status" aria-label="Submitted">{{ submitted }}</output>
  </div>
</template>
