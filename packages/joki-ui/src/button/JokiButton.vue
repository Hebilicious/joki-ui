<script setup lang="ts">
/* Button primitive with focusableWhenDisabled, non-button element support,
   async pending announcement, and optional JokiTooltip trigger hosting.

   The design follows ui-sdk's button primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/button/button.ts, packages/core/src/foundation/platform/button.ts,
   and packages/vue/src/button.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, inject, mergeProps, onBeforeUnmount, onMounted, onUpdated, shallowRef, useAttrs, useTemplateRef, watch } from "vue";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { focusElement, isLinkComponent, isTag, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { IN_TOOLTIP_CONTENT, mergeIdTokens, TOOLTIP } from "../tooltip/tooltip-context.js";
import {
  buttonMachine,
  DEFAULT_PENDING_ANNOUNCEMENT,
  isPromiseLike,
} from "./button-machine.js";
import type { ButtonState, ButtonType } from "./button-types.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ButtonState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly type?: ButtonType | undefined;
    readonly disabled?: boolean | undefined;
    readonly focusableWhenDisabled?: boolean | undefined;
    readonly pendingAnnouncement?: string | undefined;
  }>(),
  {
    as: "button",
    type: "button",
    disabled: false,
    focusableWhenDisabled: false,
    pendingAnnouncement: undefined,
  },
);

const attrs = useAttrs();
const controlRef = useTemplateRef<unknown>("control");
const [control, vEl] = usePolymorphicElement();
const formDisabled = shallowRef(false);

const inTooltipContent = inject(IN_TOOLTIP_CONTENT, false);
const tooltip = inTooltipContent ? null : inject(TOOLTIP, null);

const actor = useActorRef(buttonMachine, {
  input: {
    getAnnouncement: () => props.pendingAnnouncement ?? DEFAULT_PENDING_ANNOUNCEMENT,
    getDocument: () => control.value?.ownerDocument,
  },
});

const pending = useSelector(actor, (snapshot) => snapshot.matches("pending"));
const error = useSelector(actor, (snapshot) => snapshot.context.error);
const disabled = computed<boolean>(() => props.disabled || formDisabled.value);
const unavailable = computed<boolean>(() => disabled.value || pending.value);

const elementKind = computed<"button" | "link" | "other">(() => {
  if (isTag(props.as, "button")) return "button";
  if (isLinkComponent(props.as, attrs, undefined, control.value)) return "link";
  if (
    typeof props.as !== "string" &&
    typeof HTMLButtonElement !== "undefined" &&
    control.value instanceof HTMLButtonElement
  ) {
    return "button";
  }
  return "other";
});

watch(
  control,
  (el, _prev, onCleanup) => {
    if (el === null) {
      formDisabled.value = false;
      return;
    }
    onCleanup(
      watchFieldsetDisabled(el, (next) => {
        formDisabled.value = next;
      }),
    );
  },
  { flush: "post" },
);

function invokeClickHandlers(raw: unknown, event: MouseEvent): unknown {
  const handlers = Array.isArray(raw) ? raw : typeof raw === "function" ? [raw] : [];
  if (handlers.length === 0) return undefined;

  const waits: PromiseLike<unknown>[] = [];
  try {
    for (const fn of handlers) {
      if (typeof fn !== "function") continue;
      const result = (fn as (ev: MouseEvent) => unknown)(event);
      if (isPromiseLike(result)) waits.push(result);
    }
  } catch (caught) {
    for (const wait of waits) {
      void Promise.resolve(wait).then(undefined, () => {});
    }
    throw caught;
  }
  if (waits.length === 0) return undefined;
  if (waits.length === 1) return waits[0];
  return Promise.allSettled(waits).then((settled) => {
    for (const entry of settled) {
      if (entry.status === "rejected") throw entry.reason;
    }
  });
}

const HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

const buttonProps = computed<Record<string, unknown>>(() => {
  const kind = elementKind.value;
  const isDisabled = disabled.value;
  const isPending = pending.value;
  const unfocusable = isDisabled && !props.focusableWhenDisabled;
  const nativeDisabled = kind === "button" && unfocusable;
  const ariaDisabled = isDisabled ? !nativeDisabled : isPending;
  const tabindex =
    kind === "link" ? (unfocusable ? -1 : undefined) : kind === "other" ? (unfocusable ? undefined : 0) : undefined;

  return {
    type: kind === "button" ? props.type : undefined,
    role: kind === "other" ? "button" : undefined,
    disabled: nativeDisabled ? true : undefined,
    "aria-disabled": ariaDisabled ? "true" : undefined,
    "aria-busy": isPending ? "true" : undefined,
    tabindex,
    "data-disabled": isDisabled ? "" : undefined,
    "data-pending": isPending ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (unavailable.value) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      actor.send({
        type: "PRESS",
        run: () => invokeClickHandlers(attrs.onClick, event),
      });
    },
    onKeydown: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (unavailable.value) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          return;
        }
        callEventHandler(attrs.onKeydown, event);
        return;
      }
      callEventHandler(attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      if (elementKind.value === "other" && event.target === event.currentTarget) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) control.value?.click();
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
        }
      }
    },
    onKeyup: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (unavailable.value) {
        if (event.key === " ") {
          event.preventDefault();
          return;
        }
        callEventHandler(attrs.onKeyup, event);
        return;
      }
      callEventHandler(attrs.onKeyup, event);
      if (
        !event.defaultPrevented &&
        elementKind.value === "other" &&
        event.target === event.currentTarget &&
        event.key === " "
      ) {
        control.value?.click();
      }
    },
  };
});

const bindings = computed<Record<string, unknown>>(() => {
  const userAttrs = omitAttrs(attrs, HANDLED_ATTRS);
  if (tooltip === null) {
    return mergeProps(buttonProps.value, userAttrs);
  }
  const merged = mergeProps(tooltip.trigger, buttonProps.value, userAttrs);
  merged["aria-labelledby"] = mergeIdTokens(attrs["aria-labelledby"], tooltip.trigger["aria-labelledby"]);
  merged["aria-describedby"] = mergeIdTokens(attrs["aria-describedby"], tooltip.trigger["aria-describedby"]);
  return merged;
});

onMounted(() => {
  if (tooltip !== null) {
    tooltip.triggerElement.value = control.value;
    tooltip.inspectTrigger(control.value);
  }
});

onUpdated(() => {
  if (tooltip !== null) {
    tooltip.triggerElement.value = control.value;
    tooltip.inspectTrigger(control.value);
  }
});

onBeforeUnmount(() => {
  if (tooltip !== null && tooltip.triggerElement.value === control.value) {
    tooltip.triggerElement.value = null;
  }
});

defineExpose({ focus: () => focusElement(controlRef.value, control.value) });
</script>

<template>
  <component :is="props.as" ref="control" v-el v-bind="bindings">
    <slot :disabled="disabled" :pending="pending" :error="error" />
  </component>
</template>
