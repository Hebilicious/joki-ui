---
title: Before Hydration (joki-ui/early)
description: Answer dialog clicks, search shortcuts, and tab switches before JavaScript hydrates with joki-ui/early.
---

# Before Hydration (`joki-ui/early`)

On slow connections or low-end phones, server-rendered HTML paints before Vue finishes loading and hydrating. `joki-ui/early` ships tiny, dependency-free DOM helpers (~1.3 kB gzip, zero Vue or XState imports) meant to be bundled into an inline `<script>` in `<head>`.

This documentation site itself dogfoods `joki-ui/early`: clicking the Search bar or pressing `⌘K` opens `#site-search` before hydration, and `JokiDialog` adopts the open dialog and typed query seamlessly once Vue hydrates.

## Usage

```ts title="src/early-init.ts"
import { openDialogOnInput, selectTab, selectTabsOnInput } from "joki-ui/early";

openDialogOnInput({
  control: ".search-trigger",
  dialog: "#site-search",
  shortcut: (event) => (event.ctrlKey || event.metaKey) && event.key === "k",
  onOpen: (dialog) => dialog.querySelector("input")?.focus(),
});

selectTabsOnInput({
  onSelect: (_list, value) => localStorage.setItem("pkg-manager", value),
});
```

## API

| Export | Behavior |
| --- | --- |
| `openDialogOnInput({ control, dialog, shortcut?, onOpen? })` | Calls `showModal()` on `dialog` when `control` is clicked or `shortcut(event)` returns `true`. Calls `preventDefault()` so fallback links stay inert once scripted. Returns a cleanup function. |
| `selectTabsOnInput({ list?, loop?, activation?, onSelect? })` | Handles clicks, RTL-aware arrows, `Home`, and `End` on `[role="tablist"][data-joki-tabs]` before hydration (ignoring carousel and non-Joki tablists), updating `aria-selected`, `tabindex`, `data-state`, and panel `hidden`. Returns a cleanup function. |
| `selectTab(list, value)` | Synchronously selects a tab by `data-value` before first paint (for restoring a stored tab choice without flash). |

## Hydration adoption

- **Dialogs**: `JokiDialog` checks whether its `<dialog>` is already `open` on mount, syncs `v-model:open` to `true`, and preserves focus, caret position, and text typed before hydration.
- **Tabs**: `JokiTabs` adopts whichever tab carries `aria-selected="true"` in the DOM and emits it via `v-model`.
- **Single-install guard**: Repeated calls with the same selector are no-ops (`data-joki-dialog-input` / `data-joki-tabs-input` on `<html>`), and hydrated Vue handlers take precedence automatically.

## Bundling with VapoPress or Vite

In VapoPress, bundle and inline the script with `inlineScript`:

```ts title="vite.config.ts"
import { inlineScript, vaporpress } from "vaporpress/vite";

const earlyScript = await inlineScript("src/early-init.ts");

export default defineConfig({
  plugins: vaporpress({
    app: "src/app.ts",
    headHtml: earlyScript,
  }),
});
```
