---
title: Nuxt Module
description: Auto-import all 265 Joki* components and enable Vue 3.6 Vapor interop in Nuxt 4 with joki-ui/nuxt.
---

<script setup>
import InstallTabs from "../../src/components/InstallTabs.vue";
</script>

# Nuxt Module (`joki-ui/nuxt`)

`joki-ui/nuxt` registers every exported `Joki*` component for auto-import in Nuxt 4.6+ and enables Nuxt's Vue Vapor interop (`vue.vapor = true`) with zero injected CSS and zero runtime dependencies.

## Install

<InstallTabs packages="joki-ui xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2" npm-flags="--legacy-peer-deps" />

> **Nuxt 4 and Vue 3.6 prerelease note:** Nuxt 4 releases that depend on Vue 3.5 (such as Nuxt 4.7.1) do not resolve Vue 3.6 on their own. Until your Nuxt release resolves Vue 3.6 natively, pin `vue` and `@vue/*` to the same Vue 3.6 release in your package manager overrides so Nuxt keeps `vue.vapor` enabled:

```yaml title="pnpm-workspace.yaml"
overrides:
  vue: "3.6.0-rc.21"
  "@vue/shared": "3.6.0-rc.21"
  "@vue/runtime-dom": "3.6.0-rc.21"
  "@vue/runtime-core": "3.6.0-rc.21"
  "@vue/runtime-vapor": "3.6.0-rc.21"
  "@vue/reactivity": "3.6.0-rc.21"
  "@vue/compiler-sfc": "3.6.0-rc.21"
  "@vue/compiler-dom": "3.6.0-rc.21"
  "@vue/compiler-core": "3.6.0-rc.21"
  "@vue/server-renderer": "3.6.0-rc.21"
```

## Configure

```ts title="nuxt.config.ts"
export default defineNuxtConfig({
  modules: ["joki-ui/nuxt"],
  jokiUi: {
    prefix: "Joki", // replaces leading "Joki": "Ui" -> <UiDialog>, "" -> <Dialog>
  },
});
```

Inline module options (`["joki-ui/nuxt", { prefix: "Ui" }]`) take precedence over `jokiUi`.

## Vite (`joki-ui/resolver`)

For non-Nuxt Vite/Vue apps using `unplugin-vue-components`, import `JokiResolver` from `"joki-ui/resolver"` (it uses the same prefix-replacement rules and also exports `JOKI_COMPONENTS`):

```ts title="vite.config.ts"
import Components from "unplugin-vue-components/vite";
import { JokiResolver } from "joki-ui/resolver";

export default {
  plugins: [
    Components({
      resolvers: [JokiResolver({ prefix: "Ui" })], // default: "Joki", "" -> <Dialog>
    }),
  ],
};
```

## Behavior

- **All 265 `Joki*` components** are auto-imported at priority `-1`, so local `components/` override them cleanly without duplicate-component warnings.
- **Helpers and controllers** (`toast`, `createToaster`, `createCalendarController`, `useFieldControl`, `useSyncedChoice`) are imported explicitly from `"joki-ui"` (and token/color utilities from `"joki-ui/token"` and `"joki-ui/color"`).
- **Vapor SSR & hydration**: enables `vue.vapor = true` so Nuxt installs `vaporInteropPlugin` for both standard SFCs and `<script setup lang="ts" vapor>` pages.
