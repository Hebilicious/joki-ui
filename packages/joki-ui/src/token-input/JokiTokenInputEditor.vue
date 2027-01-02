<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { TOKEN_INPUT } from "./token-input-context.js";
import { renderStaticHtml } from "./token-input-view.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    /** Text exposed through `aria-placeholder` when empty. */
    readonly placeholder?: string | undefined;
  }>(),
  {
    as: "div",
    placeholder: undefined,
  },
);

const attrs = useAttrs();
const tokenInput = useFamily(TOKEN_INPUT, "JokiTokenInputEditor", "JokiTokenInput");
const field = useFieldControl();
const editorRef = useTemplateRef<HTMLElement>("editor");

const initialHtml = renderStaticHtml(tokenInput.getValue(), tokenInput.describe);

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const ownAttrs = computed(() => {
  const disabled = tokenInput.disabled();
  const readonly = tokenInput.readonly();
  const required = tokenInput.required();
  return {
    id: field?.id ?? tokenInput.editorId,
    role: "textbox",
    "aria-multiline": "true",
    contenteditable: disabled ? "false" : "true",
    tabindex: disabled ? undefined : 0,
    "aria-placeholder": props.placeholder,
    "aria-disabled": disabled ? "true" : undefined,
    "aria-readonly": readonly ? "true" : undefined,
    "aria-required": required ? "true" : undefined,
    "data-joki-token-editor": "",
    "data-state": tokenInput.empty() ? "empty" : "filled",
    "data-disabled": disabled ? "" : undefined,
    "data-readonly": readonly ? "" : undefined,
    "data-required": required ? "" : undefined,
    innerHTML: initialHtml,
  };
});

const bindings = computed(() => {
  if (field === null) return mergeProps(ownAttrs.value, attrs);
  const {
    disabled: _disabled,
    name: _name,
    "data-disabled": _fieldDisabled,
    "data-required": _fieldRequired,
    ...restField
  } = field.attrs({
    id: asString(attrs.id),
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, ownAttrs.value, attrs);
  if (restField["aria-describedby"] !== undefined) {
    merged["aria-describedby"] = restField["aria-describedby"];
  }
  return merged;
});

let unbindEditor: (() => void) | undefined;

onMounted(() => {
  const el = editorRef.value;
  if (el === null) return;
  field?.register(el);
  unbindEditor = tokenInput.bindEditor(el);
});

onBeforeUnmount(() => {
  unbindEditor?.();
  unbindEditor = undefined;
  field?.register(null);
});
</script>

<template>
  <component :is="props.as" ref="editor" v-bind="bindings" />
</template>
