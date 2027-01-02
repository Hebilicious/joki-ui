A state-machine-driven, headless component library for pure Vue 3.6 Vapor. **joki-ui** ships 53 accessible WAI-ARIA component families (265 tree-shakeable `Joki*` exports) with zero virtual DOM, XState v6 state machines for stateful interactions, native top-layer overlays (`<dialog>` and `popover`), SSR hydration, pre-hydration helpers (`joki-ui/early`), a zero-config Nuxt module (`joki-ui/nuxt`), and optional Effect v4 integration (`joki-ui/effect`).

## Install

```sh
pnpm add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
npm install --legacy-peer-deps joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
yarn add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
bun add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
```

While Vue 3.6 and XState 6 are in prerelease, specify those prerelease versions explicitly; use `joki-ui@next` for prerelease/beta builds of joki-ui. `npm` needs `--legacy-peer-deps` because `@xstate/vue@6.0.0-beta.2` declares `vue: "^3.2.0"`, which excludes Vue 3.6 RCs under strict peer resolution.

## Quick example

```vue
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

## Core strengths

- **Explicit state machines:** XState v6 models stateful keyboard, focus, async, and pointer interactions; model-based tests exercise WAI-ARIA behavior in real Chromium.
- **Zero virtual DOM:** Built directly for Vue 3.6 Vapor with fine-grained DOM bindings and no `asChild` or `cloneVNode` indirection.
- **Native top layer:** Popovers and dialogs escape clipping and stacking contexts natively via `popover` and `<dialog>` with CSS Anchor Positioning.

## Key entry points

- `joki-ui`: all 53 component families (tree-shakeable, `"sideEffects": false`)
- `joki-ui/color`: color parsing, space conversion, gamut mapping, mixing, contrast, and formatting utilities
- `joki-ui/token`: token serialization helpers (`fromText`, `toText`, `toLabel`, `defaultCodec`) for `JokiTokenInput`
- `joki-ui/early`: inline pre-hydration helpers (`openDialogOnInput`, `selectTabsOnInput`, `selectTab`)
- `joki-ui/nuxt`: Nuxt module auto-importing all 265 `Joki*` components with Vue Vapor interop
- `joki-ui/resolver`: `unplugin-vue-components` resolver (`JokiResolver`) and `JOKI_COMPONENTS` metadata for Vite/Vue apps
- `joki-ui/effect`: Effect v4 runtime DI, typed `Cause<E>` errors, fiber interruption, and atom bridges
- Agent docs: `.md` pages, `/llms.txt`, `/llms-full.txt`, `Accept: text/markdown`, and `/mcp`
