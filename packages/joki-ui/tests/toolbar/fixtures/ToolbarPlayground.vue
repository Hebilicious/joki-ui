<script setup lang="ts">
import { ref, useTemplateRef, watch } from "vue";
import {
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  JokiToggle,
  JokiToggleGroup,
  JokiToolbar,
  JokiToolbarButton,
  JokiToolbarGroup,
  JokiToolbarInput,
  JokiToolbarLink,
  JokiToolbarSeparator,
  type ToolbarOrientation,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly orientation?: ToolbarOrientation;
    readonly loop?: boolean;
    readonly disabled?: boolean;
    readonly locked?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly includeInputs?: boolean;
    readonly includeMenu?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly disableFirstItem?: boolean;
    readonly disableRedo?: boolean;
    readonly inputDisabled?: boolean;
    readonly linkDisabled?: boolean;
    readonly menuDisabled?: boolean;
    readonly buttonAs?: string;
    readonly initialComment?: string;
  }>(),
  {
    orientation: "horizontal",
    loop: true,
    disabled: false,
    locked: false,
    fieldsetDisabled: false,
    includeInputs: true,
    includeMenu: true,
    focusableWhenDisabled: true,
    disableFirstItem: false,
    disableRedo: true,
    inputDisabled: false,
    linkDisabled: false,
    menuDisabled: false,
    buttonAs: "button",
    initialComment: "hello",
  },
);

const emit = defineEmits<{
  action: [name: string];
  commentChange: [value: string];
}>();

const isLocked = ref(props.locked);
watch(
  () => props.locked,
  (next) => {
    isLocked.value = next;
  },
);

const styles = ref<string[]>(["bold"]);
const align = ref<string[]>(["left"]);
const spellcheck = ref(false);
const comment = ref(props.initialComment);
const fontSize = ref("14");
const toolbarRef = useTemplateRef<{ focus: () => void }>("toolbar");

function onStyleChange(next: string[]) {
  styles.value = next;
  emit("action", `style:${next.join(",")}`);
}

function onAlignChange(next: string[]) {
  align.value = next;
  emit("action", `align:${next.join(",")}`);
}

function onSpellcheckChange(next: boolean) {
  spellcheck.value = next;
  emit("action", `spellcheck:${next ? "on" : "off"}`);
}

function onFontSelect(font: string) {
  emit("action", `font:${font}`);
}

function onCommentUpdate(next: string) {
  comment.value = next;
  emit("commentChange", next);
}

function focusToolbar() {
  toolbarRef.value?.focus();
}
</script>

<template>
  <div>
    <button type="button">Before</button>
    <fieldset :disabled="props.fieldsetDisabled">
      <JokiToolbar
        ref="toolbar"
        aria-label="Formatting"
        :orientation="props.orientation"
        :loop="props.loop"
        :disabled="props.disabled"
      >
        <JokiToolbarGroup aria-label="Text" :disabled="isLocked">
          <JokiToggleGroup
            :model-value="styles"
            multiple
            aria-label="Text style"
            @update:model-value="onStyleChange"
          >
            <JokiToggle
              value="bold"
              :disabled="props.disableFirstItem"
              :focusable-when-disabled="props.focusableWhenDisabled"
            >
              Bold
            </JokiToggle>
            <JokiToggle value="italic">Italic</JokiToggle>
          </JokiToggleGroup>

          <JokiToolbarSeparator />

          <JokiToggleGroup :model-value="align" aria-label="Alignment" @update:model-value="onAlignChange">
            <JokiToggle value="left">Left</JokiToggle>
            <JokiToggle value="center">Center</JokiToggle>
          </JokiToggleGroup>

          <JokiToolbarGroup aria-label="History">
            <JokiToolbarButton :as="props.buttonAs" @click="emit('action', 'undo')">Undo</JokiToolbarButton>
            <JokiToolbarButton
              :disabled="props.disableRedo"
              :focusable-when-disabled="props.focusableWhenDisabled"
              @click="emit('action', 'redo')"
            >
              Redo
            </JokiToolbarButton>
          </JokiToolbarGroup>

          <JokiToggle :pressed="spellcheck" @update:pressed="onSpellcheckChange">Spellcheck</JokiToggle>
        </JokiToolbarGroup>

        <JokiToolbarSeparator />

        <JokiMenu v-if="props.includeMenu">
          <JokiMenuTrigger :disabled="props.menuDisabled || isLocked">Font</JokiMenuTrigger>
          <JokiMenuContent aria-label="Font">
            <JokiMenuItem @select="onFontSelect('Sans')">Sans</JokiMenuItem>
            <JokiMenuItem @select="onFontSelect('Serif')">Serif</JokiMenuItem>
          </JokiMenuContent>
        </JokiMenu>

        <JokiToolbarInput
          v-if="props.includeInputs"
          :model-value="comment"
          type="text"
          aria-label="Comment"
          :disabled="props.inputDisabled"
          :focusable-when-disabled="props.focusableWhenDisabled"
          @update:model-value="onCommentUpdate"
        />

        <JokiToolbarInput
          v-if="props.includeInputs"
          v-model="fontSize"
          type="number"
          aria-label="Font size"
        />

        <JokiToolbarGroup aria-label="Links" :disabled="isLocked">
          <JokiToolbarLink
            href="#help"
            :disabled="props.linkDisabled"
            :focusable-when-disabled="props.focusableWhenDisabled"
            @click="emit('action', 'help')"
          >
            Help
          </JokiToolbarLink>
        </JokiToolbarGroup>
      </JokiToolbar>
    </fieldset>
    <button type="button" @click="isLocked = false">Unlock</button>
    <button type="button" @click="focusToolbar">Focus toolbar</button>
    <button type="button">After</button>
  </div>
</template>
