<script setup lang="ts">
import { useActorRef, useSelector } from "@xstate/vue";
import { useId, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { menuActionMachine, type MenuItemState } from "./menu-action-machine.js";
import { MENU } from "./menu-context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{ default?(props: MenuItemState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly value?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly closeOnSelect?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { value: undefined, disabled: false, closeOnSelect: true, as: "button" },
);
const emit = defineEmits<{ select: [] }>();
const menu = useFamily(MENU, "JokiMenuItem", "JokiMenu");
const key = useId();

const actor = useActorRef(menuActionMachine, {
  input: {
    onComplete: () => {
      menu.open.value = false;
    },
  },
});

const pending = useSelector(actor, (snapshot) => snapshot.matches("pending"));
const failed = useSelector(actor, (snapshot) => snapshot.matches({ ready: "failed" }));
const error = useSelector(actor, (snapshot) => snapshot.context.error);

watch(
  () => menu.open.value,
  (open) => {
    if (!open && actor.getSnapshot().status === "active") {
      actor.send({ type: "CANCEL" });
    }
  },
);

function handleSelect(): void {
  if (actor.getSnapshot().status !== "active") return;
  actor.send({
    type: "ACTIVATE",
    value: props.value,
    action: menu.action(),
    closeOnSelect: props.closeOnSelect,
    onSelect: () => emit("select"),
  });
}
</script>

<template>
  <component
    :is="props.as"
    :type="isTag(props.as, 'button') ? 'button' : undefined"
    v-bind="
      menu.item(key, {
        disabled: props.disabled,
        pending,
        hasError: failed,
        closeOnSelect: false,
        onSelect: handleSelect,
      })
    "
  >
    <slot :disabled="props.disabled" :pending="pending" :error="error" />
  </component>
</template>
