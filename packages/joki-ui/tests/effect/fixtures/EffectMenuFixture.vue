<script setup lang="ts">
import * as Cause from "effect/Cause";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import {
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
} from "../../../src/index.js";
import {
  extractEffectCause,
  extractEffectError,
  isJokiEffectError,
  provideJokiRuntime,
  useEffectAction,
  type EffectMenuActionHandler,
} from "../../../src/effect/index.js";

export interface ArchiveDeniedError {
  readonly _tag: "ArchiveDenied";
  readonly reason: string;
}

function isArchiveDenied(value: unknown): value is ArchiveDeniedError {
  return (
    typeof value === "object" &&
    value !== null &&
    "_tag" in value &&
    value._tag === "ArchiveDenied" &&
    "reason" in value &&
    typeof value.reason === "string"
  );
}

const open = defineModel<boolean>("open", { default: false });

const props = defineProps<{
  readonly handler: EffectMenuActionHandler<ArchiveDeniedError, never>;
  readonly runtime?: ManagedRuntime.ManagedRuntime<never, never> | undefined;
}>();

if (props.runtime !== undefined) {
  provideJokiRuntime(props.runtime);
}

const onAction = useEffectAction(props.handler);

function formatTypedError(error: unknown): string {
  const denied = extractEffectError(error, isArchiveDenied);
  if (denied !== null) return `${denied._tag}:${denied.reason}`;
  if (isJokiEffectError(error)) return `kind:${error.kind}`;
  return "";
}

function hasCause(error: unknown): string {
  const cause = extractEffectCause(error);
  return cause !== null && Cause.isCause(cause) ? "yes" : "no";
}
</script>

<template>
  <JokiMenu v-model:open="open" :on-action="onAction">
    <JokiMenuTrigger>Actions</JokiMenuTrigger>
    <JokiMenuContent aria-label="Actions">
      <JokiMenuItem v-slot="{ pending, error }" value="archive">
        Archive
        <span data-testid="pending-archive">{{ pending }}</span>
        <span data-testid="error-archive">{{ formatTypedError(error) }}</span>
        <span data-testid="has-cause-archive">{{ hasCause(error) }}</span>
      </JokiMenuItem>
      <JokiMenuItem v-slot="{ pending, error }" value="delete">
        Delete
        <span data-testid="pending-delete">{{ pending }}</span>
        <span data-testid="error-delete">{{ formatTypedError(error) }}</span>
      </JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
</template>
