<script setup lang="ts">
import { shallowRef } from "vue";
import { JokiToggle, JokiToggleGroup, type ToggleGroupOrientation } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly mode?: "standalone" | "group" | "both";
    readonly initialPressed?: boolean | undefined;
    readonly defaultPressed?: boolean;
    readonly standaloneControlled?: boolean;
    readonly standaloneCancel?: boolean;
    readonly standaloneDisabled?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly as?: string;
    readonly initialGroup?: readonly string[] | undefined;
    readonly defaultGroup?: readonly string[] | undefined;
    readonly groupControlled?: boolean;
    readonly groupCancel?: boolean;
    readonly multiple?: boolean;
    readonly deselectable?: boolean;
    readonly groupDisabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly orientation?: ToggleGroupOrientation;
    readonly loop?: boolean;
    readonly includeDisabledItem?: boolean;
    readonly disableFirstItem?: boolean;
  }>(),
  {
    mode: "both",
    initialPressed: false,
    defaultPressed: false,
    standaloneControlled: true,
    standaloneCancel: false,
    standaloneDisabled: false,
    focusableWhenDisabled: false,
    as: "button",
    initialGroup: () => ["left"],
    defaultGroup: undefined,
    groupControlled: true,
    groupCancel: false,
    multiple: false,
    deselectable: true,
    groupDisabled: false,
    fieldsetDisabled: false,
    orientation: "horizontal",
    loop: true,
    includeDisabledItem: false,
    disableFirstItem: false,
  },
);

const emit = defineEmits<{
  pressedChange: [pressed: boolean];
  groupChange: [value: string[]];
}>();

const pressed = shallowRef<boolean>(props.initialPressed ?? false);
const groupValue = shallowRef<string[]>([...(props.initialGroup ?? [])]);

function onPressedUpdate(next: boolean): void {
  emit("pressedChange", next);
  if (!props.standaloneCancel) pressed.value = next;
}

function onGroupUpdate(next: string[]): void {
  emit("groupChange", next);
  if (!props.groupCancel) groupValue.value = next;
}
</script>

<template>
  <div>
    <button type="button">Before</button>
    <fieldset :disabled="props.fieldsetDisabled">
      <JokiToggle
        v-if="props.mode === 'standalone' || props.mode === 'both'"
        :pressed="props.standaloneControlled ? pressed : undefined"
        :default-pressed="props.defaultPressed"
        :disabled="props.standaloneDisabled"
        :focusable-when-disabled="props.focusableWhenDisabled"
        :as="props.as"
        @update:pressed="onPressedUpdate"
      >
        Bookmark
      </JokiToggle>

      <JokiToggleGroup
        v-if="props.mode === 'group' || props.mode === 'both'"
        :model-value="props.groupControlled ? groupValue : undefined"
        :default-value="props.defaultGroup"
        :multiple="props.multiple"
        :deselectable="props.deselectable"
        :disabled="props.groupDisabled"
        :orientation="props.orientation"
        :loop="props.loop"
        aria-label="Text alignment"
        @update:model-value="onGroupUpdate"
      >
        <JokiToggle value="left" :as="props.as" :disabled="props.disableFirstItem">Left</JokiToggle>
        <JokiToggle value="center" :as="props.as">Center</JokiToggle>
        <JokiToggle v-if="props.includeDisabledItem" value="strike" :as="props.as" disabled>
          Strikethrough
        </JokiToggle>
        <JokiToggle value="right" :as="props.as">Right</JokiToggle>
      </JokiToggleGroup>
    </fieldset>
    <button type="button">After</button>
  </div>
</template>
