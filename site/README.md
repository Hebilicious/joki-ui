# joki-ui documentation site

Bespoke documentation and interactive showcase for [joki-ui](../packages/joki-ui/README.md), built with [VapoPress](https://github.com/Hebilicious/vaporpress), `@hebilicious/cssforge`, and `@vaporpress/cloudflare`, and dogfooding `joki-ui` components across its own navigation, command search, tabs, drawers, toasts, and interactive workbench.

## Commands

```sh
moon run site:dev            # local dev server with HMR
moon run site:build          # build static assets + Cloudflare Worker output
moon run site:typecheck      # tsc -p site
moon run site:test           # verify 100% coverage of all 53 families & 265 Joki* exports
moon run site:deploy-preview # deploy branch preview to Cloudflare Workers
moon run site:deploy         # deploy production Worker
```

## Agent endpoints

- `/llms.txt` — compact index of all guides and all 53 component families
- `/llms-full.txt` — full documentation in one Markdown file
- `/components/<slug>/index.md` — clean Markdown per component (or send `Accept: text/markdown` to any route)
- `/mcp` — MCP HTTP endpoint (`site.pages.list`, `site.pages.read`, `site.pages.search`)
