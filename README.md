<div align="center">

# 🪁 joki-ui

**Accessible, unstyled components for Vue Vapor. Every popup opens in the browser's top layer.**

[![CI](https://github.com/Hebilicious/joki-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/Hebilicious/joki-ui/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/joki-ui)](https://www.npmjs.com/package/joki-ui)
[![Docs](https://img.shields.io/badge/docs-joki--ui.hebilicious.workers.dev-2ee6a6)](https://joki-ui.hebilicious.workers.dev)
![License](https://img.shields.io/badge/license-MIT-blue)
![Vue Vapor](https://img.shields.io/badge/Vue_3.6-Vapor-42b883?logo=vuedotjs&logoColor=white)
![XState](https://img.shields.io/badge/XState-2c3e50?logo=xstate&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![WAI-ARIA](https://img.shields.io/badge/WAI--ARIA-patterns-005a9c)
![Moon](https://img.shields.io/badge/monorepo-moon-6E56CF)

</div>

> [!WARNING]
> joki-ui is a work in progress. The package is `0.x`: a minor release can break its API. Pin an exact version.

## ✨ What joki-ui is

joki-ui is a component library for Vue. It is **Vapor native**: it is written for Vue's Vapor mode, with no virtual DOM.

- ♿ **Accessible.** Each component follows a WAI-ARIA pattern. It sets the roles, the `aria-` attributes, the keyboard and the focus for you.
- 🎨 **Unstyled.** joki-ui gives the behavior only. You write the classes and every style.
- 🔝 **Top layer.** Popups open in the browser's top layer. A parent's `overflow`, `z-index` or `transform` cannot clip them.
- 🖥️ **Server rendering.** The components render on the server and hydrate in the browser.
- 🪶 **Small.** Your bundler keeps only the components that you import. joki-ui alone is about 7 kB with gzip.

## 🧩 Components

| Component | Use it for | Pattern |
| --- | --- | --- |
| 💬 `JokiDialog` | A modal window, on the native `<dialog>` | Modal dialog |
| ⚠️ `JokiAlertDialog` | An interrupting confirmation modal on `<dialog>` | Alert dialog |
| 🔎 `JokiAutocomplete` | A free-text input with popup suggestions and optional inline completion | Combobox with a listbox |
| 👤 `JokiAvatar` | A user image with loading states and a delayed fallback | Avatar |
| 🗄️ `JokiDrawer` | A modal sheet from a side, closed by swipe or Escape | Modal dialog |
| 🎈 `JokiPopover` | A panel beside a button | Dialog or region |
| 🪪 `JokiHoverCard` | A preview card on hover and keyboard focus | Hover card |
| 📋 `JokiMenu` | A list of actions, or a context menu | Menu button |
| 🧭 `JokiNavigationMenu` | Top or vertical site navigation with hover and press dropdowns | Disclosure navigation |
| 📄 `JokiPagination` | Page navigation landmark with ellipsis range, step controls, link mode, and page-size support | Navigation landmark |
| 🔐 `JokiPasswordInput` | Password field with visibility toggle, caret preservation, Caps Lock hint, and `JokiField` wiring | Password input and toggle button |
| 🔽 `JokiSelect` | A choice from a list, with an optional search | Combobox with a listbox |
| ⌨️ `JokiCommand` | A command palette or a search list | Combobox with a listbox |
| 📂 `JokiCollapsible` | A section that opens and closes, on `<details>` | Disclosure |
| 🗂️ `JokiTabs` | Panels that you switch with tabs | Tabs |
| ✏️ `JokiTextarea` | Auto-resizing `<textarea>` with submit shortcuts and `JokiField` wiring | Form textarea |
| 🕒 `JokiTimeline` | A list or feed of dated events with one tab stop and arrow/Page keys | List / feed |
| 📝 `JokiField` | A form field with label, description, error and field set | Form field and fieldset |
| 📎 `JokiFileInput` | File picker, drag-and-drop dropzone, paste, validation, and removable file list | File input and roving list |
| ✏️ `JokiInput` | A Field-wired text input with adornments and a clear button | Text input and input group |
| 🏷️ `JokiLabel` | A native `<label>` that names and activates native and custom controls | Form label |
| 📜 `JokiListbox` | An always-visible single or multi-select list with ranges, groups, typeahead, and form support | Listbox |
| 📊 `JokiProgress` | A determinate or indeterminate progress indicator | Progressbar |
| 📏 `JokiMeter` | A scalar reading within a known range | Meter |
| 🔘 `JokiRadioGroup` | Mutually exclusive choices with roving focus and form inputs | Radio group |
| ⭐ `JokiRating` | Star rating with whole or half steps, hover preview, RTL arrows, and form inputs | Radio group / img (read-only) |
| 📜 `JokiScrollArea` | Native scroller with custom overlay scrollbars, draggable thumbs, RTL, and stick-to-end | Scrollable region |
| 🎛️ `JokiSegmentedControl` | Radio-group buttons with a moving indicator (`--joki-indicator-*`) | Radio group |
| ➖ `JokiSeparator` | A horizontal or vertical divider with an optional decorative mode | Separator |
| ☑️ `JokiCheckbox` | Tri-state checkbox and checkbox group with a parent checkbox | Checkbox |
| 🎚️ `JokiSlider` | One or more draggable thumbs along a track with step, RTL, vertical, and form support | Slider / multi-thumb slider |
| 🔀 `JokiSwitch` | A binary on/off control with a hidden native checkbox | Switch |
| 🔘 `JokiButton` | A button with `focusableWhenDisabled`, `JokiTooltip` hosting, and async pending announcements | Button |
| 🔘 `JokiToggle` / `JokiToggleGroup` | Standalone toggle buttons and roving-focus toggle groups | Button / toolbar roving |
| 🧩 `JokiTokenInput` | Contenteditable multiline editor with inline atomic tokens, codec, undo, clipboard, and `JokiTriggerMenu` integration | Multiline textbox with inline tokens |
| 🧰 `JokiToolbar` | Buttons, links, inputs, toggles, and menu triggers with one tab stop | Toolbar |
| 🔔 `JokiToastRegion` | Imperative toasts with pausing timers, swipe-to-dismiss, F6 focus, and live announcements | Region & live status |
| 💭 `JokiTooltip` | A label or description shown on hover and focus, with a warm group | Tooltip |
| 🏷️ `JokiTriggerMenu` | Caret-anchored suggestion listbox opened by typing a trigger character (`@`, `#`, `/`) | Trigger menu |

🚧 **More components will come over time.**

## 🚀 Quick start

### 1. Install

```sh
pnpm add joki-ui vue xstate @xstate/vue
```

Vue, `xstate` and `@xstate/vue` are peer dependencies. If your app already uses XState, joki-ui shares that copy.

### 2. Use a component

Each component is a family: a root that keeps the state, and parts inside it. Each part renders its own element. Put your classes on the parts.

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

## 📚 Documentation

The [package README](packages/joki-ui/README.md) has the full reference:

| Section | Contents |
| --- | --- |
| [Nuxt](packages/joki-ui/README.md#nuxt) | `joki-ui/nuxt`: auto-imports every `Joki*` component and enables Nuxt's Vue Vapor interop with no injected styles |
| [Effect](packages/joki-ui/README.md#effect-joki-uieffect) | `joki-ui/effect`: optional Effect v4 runtime DI, typed `Cause<E>` errors, fiber-interrupting actions/loaders/toasts, `TestClock` debounce, and `@effect/atom-vue` bridge |
| [Components](packages/joki-ui/README.md#components) | The props, events and keyboard of each component |
| [Before hydration](packages/joki-ui/README.md#before-hydration-joki-uiearly) | `joki-ui/early`: a small inline script that opens dialogs and selects tabs before the app loads |
| [Placement](packages/joki-ui/README.md#placement) | Where a popup opens, with a script or with CSS anchor positioning |
| [Styling](packages/joki-ui/README.md#styling) | The `data-` attributes and the CSS custom properties |
| [Size against ui-sdk](packages/joki-ui/README.md#size-against-ui-sdk) | The bundle size, compared with ui-sdk |

## 📦 Packages

| Package | Use |
| --- | --- |
| [`joki-ui`](packages/joki-ui/README.md) | 🪁 The component library, published to npm |
| [`@joki-ui/vapor-testing`](packages/vapor-testing/README.md) | 🧪 Renders Vapor components in Chromium for the tests. Not published |
| [`@joki-ui/bundle-eval`](packages/bundle-eval/README.md) | 📏 Compares the bundle size of joki-ui with other headless Vue libraries. Not published |
| [`@joki-ui/site`](site/README.md) | 🌐 Bespoke VapoPress documentation and interactive showcase site. Not published |

## 🛠️ Development

[proto](https://moonrepo.dev/proto) installs Node, pnpm and Moon at the versions in `.prototools`. [Moon](https://moonrepo.dev) runs every task. Moon installs the Node dependencies and Chromium before the tasks that need them.

```sh
proto install
moon run verify   # every check, as in CI
```

| Command | Use |
| --- | --- |
| `moon run verify` | Run every check: lint, conventions, types, browser tests, size against ui-sdk, bundle comparison, and the npm package in standalone Vite and Nuxt apps |
| `moon run joki-ui:test` | Run the tests of joki-ui, in Chromium |
| `moon run joki-ui:typecheck` | Check the types of joki-ui |
| `moon run joki-ui:nuxt` | Pack joki-ui into a standalone Nuxt app and check SSR and Chromium hydration |
| `moon run joki-ui:size` | Compare the bundle size with ui-sdk |
| `moon run bundle-eval:compare` | Compare the bundle size with Reka UI, Headless UI, Ark UI and ui-sdk ([bundle eval](packages/bundle-eval/README.md)) |

The work is tracked in Quadratique, in the project `JOKI`. Pull requests are squash-merged, with titles like `fix(menu): close on Tab`.

## 📄 License

[MIT](packages/joki-ui/LICENSE)
