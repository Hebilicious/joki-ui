---
title: For AI Agents
description: Consume joki-ui documentation cleanly via llms.txt, llms-full.txt, per-page .md endpoints, Accept text/markdown, and MCP.
---

# For AI Agents

Every page on this site is built for both humans and coding agents with zero HTML scraping required.

## Machine-readable endpoints

| Endpoint | Format | Use |
| --- | --- | --- |
| [`/llms.txt`](/llms.txt) | Markdown index | Compact index of all guides and all 53 component families with links to their `.md` files. |
| [`/llms-full.txt`](/llms-full.txt) | Full Markdown | Complete documentation and every component API in a single request. |
| `/components/<slug>/index.md` | Raw Markdown | Clean single-component reference with live `<script setup lang="ts" vapor>` example, anatomy, props, data attributes, and keyboard map. |
| `Accept: text/markdown` | Content negotiation | Send `Accept: text/markdown` to any URL (e.g. `curl -H 'Accept: text/markdown' https://joki-ui.hebilicious.workers.dev/components/dialog/`) to receive clean Markdown directly. |
| `/mcp` | Model Context Protocol | Exposes `site.pages.list`, `site.pages.read`, and `site.pages.search` tools over MCP HTTP. |
| `/.well-known/mcp/server-card.json` | JSON discovery | MCP server metadata and capabilities discovery. |

## Quick curl checks

```sh
# Fetch the compact index
curl -s https://joki-ui.hebilicious.workers.dev/llms.txt

# Fetch one component directly as Markdown
curl -s -H 'Accept: text/markdown' https://joki-ui.hebilicious.workers.dev/components/dialog/

# List MCP tools
curl -s -X POST https://joki-ui.hebilicious.workers.dev/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Rules for agents generating joki-ui code

1. **Always use `<script setup lang="ts" vapor>`** in Vapor apps (or auto-imports via `joki-ui/nuxt` in Nuxt 4).
2. **Never use `asChild`.** Each `Joki*` part renders its own element and forwards classes, attributes, and listeners directly. Use `as="tag"` when a different element is needed.
3. **Never overwrite managed ARIA attributes.** Let the component family own `id`, `role`, `tabindex`, `aria-expanded`, `aria-controls`, and `aria-activedescendant`.
4. **Style via `data-state` and `--joki-*` custom properties.** Popups open in the native top layer (`popover="manual"` or `<dialog>`), so do not wrap them in `<Teleport>` or fight `z-index`.
5. **Pair SSR dialogs with `has-title` / `has-description`** on `JokiDialogContent`, `JokiAlertDialogContent`, and `JokiDrawerContent` so `aria-labelledby` / `aria-describedby` exist in server HTML.
