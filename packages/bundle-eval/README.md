# Bundle eval

Compares the JavaScript that joki-ui and other headless Vue libraries add to an app. Not published.

```sh
moon run bundle-eval:compare
```

The task prints one table for each set of components, and writes the tables to `dist/results.md`. Moon keeps that
file: when no input changed, the task replays the last result in less than a second. A change to joki-ui's source, to
the comparison, or to the lockfile runs the builds again (about 10 seconds).

## What it measures

| Library | Package | Version |
| --- | --- | --- |
| joki-ui | `packages/joki-ui/dist`, as npm ships it (`joki-ui:build`) | this repository |
| Reka UI | `reka-ui` | the workspace catalog |
| Headless UI | `@headlessui/vue` | the workspace catalog |
| Ark UI | `@ark-ui/vue` | the workspace catalog |
| ui-sdk | `@ui-sdk/vue` | the workspace catalog |

For each library, the task builds the same component families with Vite for production, minified:

- **Popover**: the popover alone.
- **Popover + Select**: the popover and the select.
- **All 7 families**: dialog, popover, menu, select, command, collapsible and tabs.

[`src/libraries.ts`](src/libraries.ts) lists the exports of each family in each library. The families are matched by
what they do: joki-ui's Command is matched to a combobox, and Headless UI's Select (`Listbox`) has no search field.

Each set is built several times:

| Row | What the bundle holds |
| --- | --- |
| `Vue external` | The library and its own dependencies. Vue stays out. |
| `+ Vue runtime` | The same, with the Vue runtime that mounts it: a Vapor app for joki-ui, a virtual-DOM app for the others. |
| `Vue and XState external` | joki-ui alone, as in an app that already ships XState. |

The sizes are raw, gzip and Brotli, each at its highest level, in kB.

## Limits

- The entries import the components and render no template. The `+ Vue runtime` rows hold what the components and
  the mount need, not the runtime code that real templates add. `moon run joki-ui:size` builds complete pages with
  joki-ui and ui-sdk.
- Headless UI does not place its popups. An app adds a positioning library, such as Floating UI, to it.
- The task is a comparison, not a check: it never fails on a size. `moon run verify` runs it, so CI runs it on each
  pull request that changes an input and on each push to `main`. CI copies `dist/results.md` to the job summary.

## Updates

Renovate opens a pull request when Reka UI, Headless UI, Ark UI or ui-sdk publishes a new version, and merges it
when every required check passes ([`renovate.json`](../../renovate.json)). ui-sdk is also the reference of `joki-ui:size`, so its update runs that check
too.

## Add a library

1. Add the package to the workspace catalog with an exact version: `pnpm add -D <package>@<version>` in this folder.
2. Add an entry to `libraries` in [`src/libraries.ts`](src/libraries.ts), with the exports of each family.
3. Add the package to `matchPackageNames` in [`renovate.json`](../../renovate.json).
4. Run `moon run bundle-eval:test`. It fails when a listed export does not exist.
