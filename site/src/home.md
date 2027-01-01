joki-ui provides 53 WAI-ARIA component families (265 `Joki*` exports) built directly for Vue Vapor with zero virtual DOM, XState state machines, SSR hydration, pre-hydration DOM helpers (`joki-ui/early`), a zero-config Nuxt module (`joki-ui/nuxt`), and optional Effect v4 integration (`joki-ui/effect`).

## Install

```sh
pnpm add joki-ui vue xstate @xstate/vue
```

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

## Key entrypoints

- `joki-ui`: all 53 component families (tree-shakeable, `"sideEffects": false`)
- `joki-ui/early`: inline pre-hydration helpers (`openDialogOnInput`, `selectTabsOnInput`, `selectTab`)
- `joki-ui/nuxt`: Nuxt module auto-importing all 265 `Joki*` components with Vue Vapor interop
- `joki-ui/effect`: Effect v4 runtime DI, typed `Cause<E>` errors, fiber interruption, and atom bridges
