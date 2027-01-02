<div align="center">

# joki-ui

**State-machine-driven, headless UI primitives for Vue 3.6 Vapor. Every popup opens in the browser's native top layer.**

[![CI](https://github.com/Hebilicious/joki-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/Hebilicious/joki-ui/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/joki-ui)](https://www.npmjs.com/package/joki-ui)
[![Docs](https://img.shields.io/badge/docs-joki--ui.hebilicious.workers.dev-2ee6a6)](https://joki-ui.hebilicious.workers.dev)
![License](https://img.shields.io/badge/license-MIT-blue)
![Vue Vapor](https://img.shields.io/badge/Vue_3.6-Vapor-42b883?logo=vuedotjs&logoColor=white)
![XState](https://img.shields.io/badge/XState-2c3e50?logo=xstate&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![WAI-ARIA](https://img.shields.io/badge/WAI--ARIA-patterns-005a9c)
![Moon](https://img.shields.io/badge/monorepo-moon-6E56CF)

[Documentation](https://joki-ui.hebilicious.workers.dev) | [Components](https://joki-ui.hebilicious.workers.dev/components/) | [llms.txt](https://joki-ui.hebilicious.workers.dev/llms.txt) | [MCP](https://joki-ui.hebilicious.workers.dev/docs/agents/)

</div>

> [!WARNING]
> joki-ui is a work in progress. The package is `0.x`: a minor release can break its API. Pin an exact version.

## What joki-ui is

joki-ui is a headless component library written directly for Vue 3.6 Vapor, with no virtual DOM. It ships 53 WAI-ARIA component families (265 `Joki*` exports).

- **Explicit state machines.** Complex stateful interactions (such as popups, focus restoration, async actions, and hover corridors) run on XState v6 state machines, verified with model-based tests in Chromium, while simpler controls use plain Vue reactivity.
- **Headless and Vapor-native.** Each part renders its own semantic element and forwards classes, attributes, and listeners with no `asChild` prop or VNode cloning.
- **Native top layer.** Popups use native `<dialog>` and `popover="manual"` so ancestor `overflow`, `z-index`, or `transform` rules cannot clip them.
- **Server rendering and pre-hydration.** Dual builds ship Vapor client code and Vue SSR code, with `joki-ui/early` helpers to handle dialog and tab input before hydration.
- **Tree-shakeable.** Every module ships in its own file with `"sideEffects": false`, so bundlers keep only the families you import (about 7 kB gzip for `JokiPopover` and `JokiSelect`, with Vue and XState external; see [size against ui-sdk](packages/joki-ui/README.md#size-against-ui-sdk)).

## Components

Browse all 53 component families with live demos, API references, and keyboard maps (where applicable) on the [components catalog](https://joki-ui.hebilicious.workers.dev/components/).

| Category | Count | Components |
| --- | ---: | --- |
| Overlays and popups | 9 | [`JokiDialog`](https://joki-ui.hebilicious.workers.dev/components/dialog/), [`JokiAlertDialog`](https://joki-ui.hebilicious.workers.dev/components/alert-dialog/), [`JokiDrawer`](https://joki-ui.hebilicious.workers.dev/components/drawer/), [`JokiPopover`](https://joki-ui.hebilicious.workers.dev/components/popover/), [`JokiHoverCard`](https://joki-ui.hebilicious.workers.dev/components/hover-card/), [`JokiTooltip`](https://joki-ui.hebilicious.workers.dev/components/tooltip/), [`JokiMenu`](https://joki-ui.hebilicious.workers.dev/components/menu/), [`JokiMenubar`](https://joki-ui.hebilicious.workers.dev/components/menubar/), [`JokiToastRegion`](https://joki-ui.hebilicious.workers.dev/components/toast/) |
| Selection and search | 7 | [`JokiSelect`](https://joki-ui.hebilicious.workers.dev/components/select/), [`JokiCombobox`](https://joki-ui.hebilicious.workers.dev/components/combobox/), [`JokiAutocomplete`](https://joki-ui.hebilicious.workers.dev/components/autocomplete/), [`JokiCommand`](https://joki-ui.hebilicious.workers.dev/components/command/), [`JokiListbox`](https://joki-ui.hebilicious.workers.dev/components/listbox/), [`JokiTriggerMenu`](https://joki-ui.hebilicious.workers.dev/components/trigger-menu/), [`JokiTree`](https://joki-ui.hebilicious.workers.dev/components/tree/) |
| Forms and inputs | 14 | [`JokiField`](https://joki-ui.hebilicious.workers.dev/components/field/), [`JokiLabel`](https://joki-ui.hebilicious.workers.dev/components/label/), [`JokiInput`](https://joki-ui.hebilicious.workers.dev/components/input/), [`JokiTextarea`](https://joki-ui.hebilicious.workers.dev/components/textarea/), [`JokiPasswordInput`](https://joki-ui.hebilicious.workers.dev/components/password-input/), [`JokiNumberInput`](https://joki-ui.hebilicious.workers.dev/components/number-input/), [`JokiOtpInput`](https://joki-ui.hebilicious.workers.dev/components/otp-input/), [`JokiFileInput`](https://joki-ui.hebilicious.workers.dev/components/file-input/), [`JokiTokenInput`](https://joki-ui.hebilicious.workers.dev/components/token-input/), [`JokiCheckbox`](https://joki-ui.hebilicious.workers.dev/components/checkbox/), [`JokiRadioGroup`](https://joki-ui.hebilicious.workers.dev/components/radio/), [`JokiSwitch`](https://joki-ui.hebilicious.workers.dev/components/switch/), [`JokiSlider`](https://joki-ui.hebilicious.workers.dev/components/slider/), [`JokiRating`](https://joki-ui.hebilicious.workers.dev/components/rating/) |
| Date, time, and color | 5 | [`JokiCalendar`](https://joki-ui.hebilicious.workers.dev/components/calendar/), [`JokiDateInput`](https://joki-ui.hebilicious.workers.dev/components/date-input/), [`JokiDatePicker`](https://joki-ui.hebilicious.workers.dev/components/date-picker/), [`JokiTimeInput`](https://joki-ui.hebilicious.workers.dev/components/time-input/), [`JokiColorPicker`](https://joki-ui.hebilicious.workers.dev/components/color-picker/) |
| Navigation and actions | 7 | [`JokiNavigationMenu`](https://joki-ui.hebilicious.workers.dev/components/navigation-menu/), [`JokiTabs`](https://joki-ui.hebilicious.workers.dev/components/tabs/), [`JokiPagination`](https://joki-ui.hebilicious.workers.dev/components/pagination/), [`JokiStepper`](https://joki-ui.hebilicious.workers.dev/components/stepper/), [`JokiToolbar`](https://joki-ui.hebilicious.workers.dev/components/toolbar/), [`JokiButton`](https://joki-ui.hebilicious.workers.dev/components/button/), [`JokiToggle` / `JokiToggleGroup`](https://joki-ui.hebilicious.workers.dev/components/toggle/) |
| Disclosure, layout, and display | 11 | [`JokiAccordion`](https://joki-ui.hebilicious.workers.dev/components/accordion/), [`JokiCollapsible`](https://joki-ui.hebilicious.workers.dev/components/collapsible/), [`JokiCarousel`](https://joki-ui.hebilicious.workers.dev/components/carousel/), [`JokiResizable`](https://joki-ui.hebilicious.workers.dev/components/resizable/), [`JokiScrollArea`](https://joki-ui.hebilicious.workers.dev/components/scroll-area/), [`JokiSegmentedControl`](https://joki-ui.hebilicious.workers.dev/components/segmented-control/), [`JokiAvatar`](https://joki-ui.hebilicious.workers.dev/components/avatar/), [`JokiProgress`](https://joki-ui.hebilicious.workers.dev/components/progress/), [`JokiMeter`](https://joki-ui.hebilicious.workers.dev/components/meter/), [`JokiSeparator`](https://joki-ui.hebilicious.workers.dev/components/separator/), [`JokiTimeline`](https://joki-ui.hebilicious.workers.dev/components/timeline/) |

## Quick start

### 1. Install

```sh
pnpm add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
npm install --legacy-peer-deps joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
yarn add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
bun add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
```

`vue`, `xstate`, and `@xstate/vue` are peer dependencies. While Vue 3.6 and XState 6 are in prerelease, install those explicit prerelease versions rather than bare names (which resolve npm `latest` tags); use `joki-ui@next` if you want a prerelease/beta build of joki-ui. `npm` needs `--legacy-peer-deps` because `@xstate/vue@6.0.0-beta.2` declares `vue: "^3.2.0"`, which rejects Vue 3.6 RCs under strict peer resolution. If your app already uses XState, joki-ui shares that copy.

### 2. Use a component

Each component is a family: a root that owns state, and parts inside it. Each part renders its own element. Put your classes directly on the parts.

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

### 3. Style it

Write your own CSS. joki-ui sets `data-` attributes for state, such as `data-state="open"` and `data-highlighted`:

```css
.panel[data-state="open"] {
  animation: fade-in 120ms ease-out;
  transform-origin: var(--joki-transform-origin);
}
```

## Documentation

The full interactive documentation lives at [joki-ui.hebilicious.workers.dev](https://joki-ui.hebilicious.workers.dev):

| Guide | Contents |
| --- | --- |
| [Quick Start](https://joki-ui.hebilicious.workers.dev/docs/) | Installation, Vapor setup, dual SSR/client builds, and tree-shaking |
| [Components](https://joki-ui.hebilicious.workers.dev/components/) | Live demos, anatomy, props, data attributes, and keyboard maps (where applicable) for all 53 families |
| [Styling and Top Layer](https://joki-ui.hebilicious.workers.dev/docs/styling/) | `data-state` attributes, `--joki-*` custom properties, and top-layer styling |
| [Placement](https://joki-ui.hebilicious.workers.dev/docs/placement/) | Anchored popup positioning via script or CSS Anchor Positioning |
| [Before Hydration](https://joki-ui.hebilicious.workers.dev/docs/early/) | `joki-ui/early`: inline helpers that handle dialog and tab input before hydration |
| [Nuxt Module](https://joki-ui.hebilicious.workers.dev/docs/nuxt/) | `joki-ui/nuxt`: auto-imports all 265 `Joki*` components and enables Vue Vapor interop |
| [Effect v4](https://joki-ui.hebilicious.workers.dev/docs/effect/) | `joki-ui/effect`: optional Effect v4 runtime DI, typed `Cause<E>` errors, fiber interruption, and `@effect/atom-vue` bridge |
| [For AI Agents](https://joki-ui.hebilicious.workers.dev/docs/agents/) | `llms.txt`, `llms-full.txt`, per-page Markdown, content negotiation, and MCP |
| [Package README](packages/joki-ui/README.md) | Package setup, Nuxt, Effect, placement, offline API notes, and [size comparison against ui-sdk](packages/joki-ui/README.md#size-against-ui-sdk) |

## For AI agents

Every documentation page is served as clean Markdown alongside an MCP server:

| Endpoint | Use |
| --- | --- |
| [`/llms.txt`](https://joki-ui.hebilicious.workers.dev/llms.txt) | Compact index of all guides and all 53 component families |
| [`/llms-full.txt`](https://joki-ui.hebilicious.workers.dev/llms-full.txt) | Complete documentation and component APIs in one Markdown file |
| `/components/<slug>/index.md` | Raw Markdown for any component (or send `Accept: text/markdown` to any route) |
| `/mcp` | MCP HTTP endpoint with `site.pages.list`, `site.pages.read`, and `site.pages.search` (discovery at `/.well-known/mcp/server-card.json`) |

## Packages

| Package | Use |
| --- | --- |
| [`joki-ui`](packages/joki-ui/README.md) | The component library, published to npm |
| [`@joki-ui/vapor-testing`](packages/vapor-testing/README.md) | Renders Vapor components in Chromium for the tests. Not published |
| [`@joki-ui/bundle-eval`](packages/bundle-eval/README.md) | Compares the bundle size of joki-ui with other headless Vue libraries. Not published |
| [`@joki-ui/site`](site/README.md) | VapoPress documentation site deployed at [joki-ui.hebilicious.workers.dev](https://joki-ui.hebilicious.workers.dev). Not published |

## Development

[proto](https://moonrepo.dev/proto) installs Node, pnpm, and Moon at the versions in `.prototools`. [Moon](https://moonrepo.dev) runs every task and installs the Node dependencies and Chromium before the tasks that need them.

```sh
proto install
moon run verify   # every check, as in CI
```

| Command | Use |
| --- | --- |
| `moon run verify` | Run every check: lint, conventions, type checks, browser tests, size against ui-sdk, bundle comparison, standalone Vite and Nuxt consumer checks, and the docs site build and tests |
| `moon run joki-ui:test` | Run the joki-ui tests in Chromium |
| `moon run joki-ui:typecheck` | Type-check joki-ui |
| `moon run joki-ui:conventions` | Verify component conventions, exports, Nuxt sync, and test folders |
| `moon run joki-ui:nuxt` | Pack joki-ui into a standalone Nuxt app and check SSR and Chromium hydration |
| `moon run joki-ui:size` | Compare the bundle size with ui-sdk |
| `moon run bundle-eval:compare` | Compare the bundle size with Reka UI, Headless UI, Ark UI, and ui-sdk ([bundle eval](packages/bundle-eval/README.md)) |
| `moon run site:dev` | Start the local VapoPress documentation dev server |
| `moon run site:build` | Build static assets and the Cloudflare Worker output for the docs site |
| `moon run site:test` | Verify catalog coverage across all 53 families and 265 `Joki*` exports |
| `moon run site:deploy` | Deploy the prebuilt docs Worker to Cloudflare Workers |

The work is tracked in Quadratique, in the project `JOKI`. Pull requests are squash-merged with semantic titles like `fix(menu): close on Tab`.

## License

[MIT](packages/joki-ui/LICENSE)
