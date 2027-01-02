<script setup lang="ts">
import { computed, inject, useAttrs, useId } from "vue";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { MENU } from "./menu-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly disabled?: boolean | undefined;
    readonly focusableWhenDisabled?: boolean | undefined;
  }>(),
  {
    as: "button",
    disabled: false,
    focusableWhenDisabled: undefined,
  },
);
const attrs = useAttrs();
const menu = useFamily(MENU, "JokiMenuTrigger", "JokiMenu");
menu.registerTrigger();
const rovingScope = inject(ROVING_SCOPE, null);

const rovingKey = `joki-menu-trigger-${useId()}`;
const [control, vEl] = usePolymorphicElement();

const isDisabled = computed<boolean>(() => (rovingScope?.disabled() ?? false) || props.disabled);
const isFocusable = computed<boolean>(() => !isDisabled.value || (props.focusableWhenDisabled ?? rovingScope !== null));

if (rovingScope !== null) {
  rovingScope.register({
    key: rovingKey,
    control,
    disabled: () => isDisabled.value,
    focusable: () => isFocusable.value,
  });
}

const bindings = computed<Record<string, unknown>>(() => {
  const { onClick: menuClick, onKeydown: menuKeydown, onFocus: menuFocus, ...menuAttrs } = menu.trigger;
  const disabled = isDisabled.value;
  const focusable = isFocusable.value;
  const inMenubar = "role" in menuAttrs && menuAttrs.role === "menuitem";

  return buildActionBindings({
    as: props.as,
    element: control.value,
    disabled,
    focusableWhenDisabled: focusable,
    tabindex: rovingScope !== null ? (focusable ? (rovingScope.isTabStop(rovingKey) ? 0 : -1) : undefined) : undefined,
    keyboardActivation: !inMenubar,
    attrs,
    extra: {
      ...menuAttrs,
      ...(disabled ? { "data-disabled": "" } : {}),
      ...(rovingScope !== null ? { "data-orientation": rovingScope.orientation() } : {}),
      onFocus:
        menuFocus === undefined && rovingScope === null
          ? undefined
          : () => {
              menuFocus?.();
              rovingScope?.remember(rovingKey);
            },
    },
    onPress: () => menuClick(),
    onKeydown: (event) => {
      if (!isDisabled.value) menuKeydown(event);
    },
  });
});

defineExpose({ focus: () => (control.value ?? menu.elements.trigger())?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :open="menu.open.value" />
  </component>
</template>
