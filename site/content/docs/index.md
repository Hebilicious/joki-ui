---
title: Quick Start
description: Install joki-ui and render your first accessible Vue 3.6 Vapor component on the native top layer.
---

<script setup>
import InstallTabs from "../../src/components/InstallTabs.vue";
</script>

# Quick Start

**joki-ui** provides 53 accessible, unstyled component families (265 `Joki*` exports) built directly for **Vue 3.6 Vapor** with zero virtual DOM. Every popup uses the browser's native top layer (`<dialog>` or `popover="manual"`), and stateful interactions run on explicit XState machines.

> The package is `0.x`: pin an exact version while the API stabilizes.

## Install

<InstallTabs packages="joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2" npm-flags="--legacy-peer-deps" />

`vue`, `xstate`, and `@xstate/vue` are peer dependencies. While Vue 3.6 and XState 6 are in prerelease, install those explicit prerelease versions rather than bare names (which resolve npm `latest`); use `joki-ui@next` if you want a prerelease/beta build of joki-ui. `npm` needs `--legacy-peer-deps` because `@xstate/vue@6.0.0-beta.2` declares `vue: "^3.2.0"`, which rejects Vue 3.6 RCs under strict peer resolution. If your app already uses XState, joki-ui shares that copy.

## Minimal example

Each widget is a family: a root that owns state and parts that render their own DOM elements. Put your classes directly on the parts.

```vue title="DetailsPopover.vue"
<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiPopover, JokiPopoverContent, JokiPopoverTrigger } from "joki-ui";

const open = ref(false);
</script>

<template>
  <JokiPopover v-model:open="open" :placement="{ side: 'bottom', offset: 6 }">
    <JokiPopoverTrigger class="button">Details</JokiPopoverTrigger>
    <JokiPopoverContent class="panel" aria-label="Details">
      Hello from the top layer.
    </JokiPopoverContent>
  </JokiPopover>
</template>
```

## Parts render their own elements

joki-ui has no `asChild` prop because Vue Vapor compiles templates directly without cloning slot VNodes. Instead, every part renders a semantic element (`<button>`, `<div>`, `<input>`, `<details>`, `<dialog>`, `<nav>`) and forwards your classes, attributes, and event listeners onto it:

- Pass `as="section"`, `as="ul"`, or `as="a"` to change the rendered tag on parts that support `as`.
- Do not override `id`, `role`, `tabindex`, or ARIA attributes managed by the family (`aria-expanded`, `aria-controls`, `aria-activedescendant`).
- Parts used outside their root throw `<Part> must be used inside <Root>`.

## Server rendering and tree-shaking

The package ships dual ESM builds:

- **Browser (`browser`, `default`)**: compiled for Vue Vapor (`createVaporApp` / `createVaporSSRApp`).
- **Server (`node`)**: compiled for Vue's `renderToString`, hydrating in the browser without layout reads on mount.
- **Side-effect free (`"sideEffects": false`)**: every component lives in its own module so bundlers keep only the families you import (~7 kB gzip for joki-ui alone).

## Next steps

- [Browse all 53 components](/components/) with live interactive examples and API references
- [Styling & Top Layer](/docs/styling/)
- [Before Hydration (`joki-ui/early`)](/docs/early/)
- [Nuxt Module (`joki-ui/nuxt`)](/docs/nuxt/)
- [Effect v4 (`joki-ui/effect`)](/docs/effect/)
