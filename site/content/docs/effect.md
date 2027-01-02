---
title: Effect v4
description: Optional Effect v4 integration via joki-ui/effect with ManagedRuntime DI, typed Cause<E> errors, fiber interruption, and atom bridges.
---

<script setup>
import InstallTabs from "../../src/components/InstallTabs.vue";
</script>

# Effect v4 (`joki-ui/effect`)

The optional `"joki-ui/effect"` subpath integrates **Effect v4** (`effect ^4.2.3`) with joki-ui's async components while keeping core `"joki-ui"` free of Effect dependencies.

## Install

<InstallTabs packages="effect" optional-packages="@effect/atom-vue" optional-comment="# Optional: for reactive atom bridges" />

`joki-ui/effect` externalizes `effect` and has no runtime import of `@effect/atom-vue`, so apps installing only `effect` bundle and type-check cleanly under `skipLibCheck: false`.

## Runtime DI

Create a typed runtime context in a shared TypeScript module for services `R` (and optional layer build errors `ER`), provide a `ManagedRuntime` or `Layer` once in an ancestor, and pass that context (or an explicit `ManagedRuntime`) via `{ runtime }` to any composable whose Effect requires services:

```ts title="src/runtime.ts"
import { createJokiRuntimeContext } from "joki-ui/effect";
import type { ApiClient } from "./api";

export const AppRuntime = createJokiRuntimeContext<ApiClient>("App");
```

```vue title="App.vue"
<script setup lang="ts" vapor>
import { ApiClientLive } from "./api";
import { AppRuntime } from "./runtime";

// Builds ManagedRuntime, provides it on AppRuntime's key, and disposes onScopeDispose.
AppRuntime.provideLayer(ApiClientLive);
</script>
```

| Export | Purpose |
| --- | --- |
| `createJokiRuntimeContext<R, ER>(name?)` | Creates a typed, isolated DI context (`provideRuntime`, `provideLayer`, `useRuntime`) that throws immediately if no provider is mounted. |
| `provideJokiRuntime(runtime)` | Provides an existing infallible (`ER = never`) `ManagedRuntime` via the default `JOKI_RUNTIME` key. |
| `provideJokiLayer(layer, options?)` | Builds a `ManagedRuntime` from an infallible (`ER = never`) `layer`, provides it via `JOKI_RUNTIME`, and disposes it via `onScopeDispose`. |
| `useJokiRuntime(context?)` | Resolves a typed `JokiRuntimeContext` (failing fast if missing) or returns the default `R = never, ER = never` runtime with a `Layer.empty` fallback. |

## Typed errors (`Cause<E>`)

Across Promise boundaries (`JokiMenu`, `useAsyncOptions`, `JokiTriggerMenu`), failures reject with `JokiEffectError<E>` instead of losing typed `Cause<E>` information:

- `JokiEffectError<E>`: `Error` subclass exposing `cause`, `kind` (`"fail" | "die" | "interrupt"`), `error`, `defect`, and `isInterrupted`.
- `isJokiEffectError(value)`, `extractEffectCause(value)`, `extractEffectError(value, predicate)`: narrow `unknown` slot errors with full TypeScript inference.

## Component bridges

| Export | Component target | Behavior |
| --- | --- | --- |
| `effectAction` / `useEffectAction` | `JokiMenu` `@action` | Runs `Effect<unknown, E, R>`, keeps item pending, interrupts fiber on close/unmount, surfaces `JokiEffectError<E>` in item slot. |
| `effectLoader` | `useAsyncOptions` | Adapts `(query, { signal, page }) => Effect<AsyncOptionsPage<Item>, E, R>` with automatic fiber interruption. |
| `useEffectOptions` | `JokiCombobox`, `JokiSelect`, `JokiAutocomplete` | Debounces via Effect `Clock` (testable with `TestClock`), interrupts superseded fibers, supports `loadMore`, exposes typed `error` and `cause`. |
| `effectTriggerLoader` / `useEffectTriggerLoader` | `JokiTriggerMenu` | Runs caret-triggered loaders as interruptible Effects. |
| `effectToast` / `useEffectToast` | `Toaster` / `JokiToastRegion` | Runs `Effect<A, E, R>` with typed `success`, `error`, `defect`, and `interrupt` callbacks; dismissing a loading toast interrupts its fiber by default. |
| `useAtomOptions` | `@effect/atom-vue` | Bridges an Effect atom into combobox/select options; share a registry via `provide(registryKey, registry)` or pass `{ registry }`. |
