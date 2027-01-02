# joki-ui documentation site

Documentation site for [joki-ui](../packages/joki-ui/README.md), live at [joki-ui.hebilicious.workers.dev](https://joki-ui.hebilicious.workers.dev). Built with [VapoPress](https://github.com/Hebilicious/vaporpress), `@hebilicious/cssforge`, and `@vaporpress/cloudflare`, using `joki-ui` components for its own navigation, command search, install tabs, drawers, toasts, and interactive state-machine demos.

## Commands

```sh
moon run site:dev            # local dev server with HMR
moon run site:build          # build static assets and Cloudflare Worker output
moon run site:typecheck      # tsc -p site
moon run site:test           # verify coverage of all 53 families and 265 Joki* exports
moon run site:deploy-preview # deploy branch preview to Cloudflare Workers
moon run site:deploy         # deploy production Worker
```

## Agent endpoints

- `/llms.txt`: compact index of all guides and all 53 component families
- `/llms-full.txt`: full documentation in one Markdown file
- `/components/<slug>/index.md`: raw Markdown per component (or send `Accept: text/markdown` to any route)
- `/mcp`: MCP HTTP endpoint (`site.pages.list`, `site.pages.read`, `site.pages.search`), with discovery at `/.well-known/mcp/server-card.json`
