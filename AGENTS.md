We use Quadratique for issues: every task is an issue there. Use the `quadratique` skill (`.agents/skills/quadratique/SKILL.md`) for anything about tasks.

## Component conventions

- `moon run joki-ui:conventions` checks the mechanical rules: `<script setup lang="ts">` (no explicit `vapor` attribute), no `asChild`, `v-bind` listeners instead of static `@event`/`v-on`/`v-model`/`:on*` directives on `<component>` and child components, explicit `defineSlots<...>()` on slotted `Joki*.vue` components, safe DOM element resolution on polymorphic `<component>` refs via `usePolymorphicElement()` (or `resolveElement()`/`focusElement()`) instead of raw `useTemplateRef`, `data-state` instead of ui-sdk boolean `data-*` attributes, `--joki-*` CSS custom properties, named exports in `src/index.ts` for every `Joki*.vue`, exact sync between `src/index.ts` and `src/nuxt/components.ts`, and a matching `tests/<family>/` test folder. New exported `Joki*.vue` parts must also be added to `packages/joki-ui/src/nuxt/components.ts` and `packages/joki-ui/consumer/nuxt/pages/index.vue` (verified by `moon run joki-ui:nuxt`).
- Parts render their own element (with an `as` prop where appropriate) and forward call-site attributes and listeners. Parts that require a root read family context with `useFamily` (`src/shared/context.ts`) so out-of-root usage throws `<Part> must be used inside <Root>`.
- Keep mounting SSR-safe (avoid forced layout reads on mount; adopt pre-hydration DOM state where applicable) and keep modules side-effect-free for tree-shaking.

## Component state

- When a component has an implicit state machine, express its states and transitions explicitly with XState. Look for interactions where the same event has different effects depending on an earlier action still in progress. Use plain Vue refs when the component has no implicit state machine. See [JOKI-11](http://quadratique.localhost/issues/JOKI-11).

## Testing and WAI-ARIA patterns

- When a component family has an XState machine or stateful pointer, keyboard, focus or `v-model` interleavings, add model-based tests alongside its unit and WAI-ARIA pattern tests: `<domain>.model.ts` for the behavioral model and `<domain>.mbt.test.ts` for the browser-mode tests in `packages/joki-ui/tests/<domain>/`.
- Drive the rendered Vue Vapor widget in Vitest browser mode against its user-observable contract rather than unit-testing the internal machine in isolation. Follow Stately's XState v6 guide (https://stately.ai/docs/model-based-testing.mdx) and see [PR #55](https://github.com/Hebilicious/joki-ui/pull/55) for examples.
- When a component needs a WAI-ARIA pattern not yet in `packages/joki-ui/tests/shared/check-pattern.ts`, add its own `packages/joki-ui/tests/shared/support/<pattern>-pattern.ts` file (following `tree-pattern.ts`) and wire it into `check-pattern.ts`.

## Layout

- Each component family keeps its files in one folder of `packages/joki-ui/src/`: `popover/`, `menu/`, `select/`. The folder holds the family's `.vue` parts, its context, its composable and its machine. A new part or a new family goes in its own family's folder.
- Code that more than one family uses goes in `src/shared/`.
- `tests/` has the same folders as `src/`, each with its own `fixtures/`.

## Branches and pull requests

- Never work directly on `main`. GitHub blocks pushes to `main`. Changes go in through a pull request that is merged with a squash merge.
- Each issue gets its own branch and its own worktree in `.worktrees/<branch>`. Create it from `main` with `git worktree add .worktrees/<branch> -b <branch> main`, and do all the work in that worktree. Keep the main worktree as you found it.
- When you start a subagent, tell it which branch and worktree it uses: the parent's, or a new one that you name. The subagent does not choose.
- Commit titles and pull request titles are semantic: `type(scope): subject`, for example `fix(menu): close on Tab`. The types are `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` and `revert`. The scope is required. Add `!` after the scope for a breaking change. The `semantic` check (`scripts/check-semantic.sh`) enforces this. The pull request title and body become the commit on `main`.
- Push the branch and open a pull request against `main` with `gh pr create --base main --head <branch>`. The body ends with a `Refs: JOKI-<n>` line for each issue that the pull request does, so that the squash commit carries it and Quadratique sees the merge.
- When a change is too large for one pull request, use `gh stack` (see `.agents/skills/gh-stack`): one branch and one pull request for each layer, in one worktree. Use it when the work splits into layers that a reviewer can read one at a time.
- When an issue is stacked on another (`quadratique issue link --kind stacked-on`), its branch is a layer of a `gh stack` on that issue's branch, in the same worktree. Never open a pull request whose base is another feature branch by hand.
- Before pushing a pull request, run focused tests for the changed family (`pnpm --filter joki-ui exec vp test run tests/<family>`), `moon run joki-ui:typecheck`, `moon run joki-ui:conventions`, and `moon run lint` locally; rely on CI (`moon ci`, `semantic`, `lighthouse`) for the full suite so parallel worktrees do not contend on Chromium and packaging runs.
- Pull requests do not require human review. Follow `$implement`: run `$no-comments` (Comment Sicko), cross-provider `$code-review` (`implementation provider != review provider` per global `~/.agents/AGENTS.md`, or `$doc-review` for docs-only PRs), and `$razor` before opening/merging, then merge autonomously through `$integrate` once every required CI check is green.
- **Parallel waves use top-level sessions, never subagents:** When dispatching a wave of parallel issues, launch independent top-level T3 sessions with `t3_thread_launch` (`workspaceStrategy: { type: "worktree", baseRef: "origin/main", startFromOrigin: true }`), never `delegate_task` subagents. Subagents cannot spawn their own subagents, which prevents them from running `$no-comments`, cross-provider `$code-review`, and `$razor`.
- Each session owns its own branch. Do not push to, rebase or merge a branch that another session owns.
- The session that merges a branch makes CI pass on it. Rebase on `main`, fix what fails, and merge only when every required check is green. Never skip or weaken a check to make it pass.
- To bring a branch up to date with `main`, rebase it and push it with `--force-with-lease`. Do not use `gh pr update-branch`: it adds a merge commit, and the `semantic` check rejects the title of that commit. Push only when `git status` shows no rebase in progress.
- Merge a stack with `gh stack merge <top pull request> --yes --squash`. GitHub does not merge one pull request of a stack by itself, and does not change its base.
- "Merge" means the work is on `main` both locally and on `origin`: merge the pull request and pull `main`. It is one step: never stop halfway, and never ask whether to do the second half. `main` and `origin/main` are always the same commit: check before reporting a merge as done, and if you find them apart, pull.
- After the merge, remove the worktree with `git worktree remove .worktrees/<branch>`.

## Checks

- proto installs the tools (`.prototools`). Moon runs the operations: each package is a Moon project with `typecheck` and `test` tasks, listed in `.moon/workspace.yml`. Do not add `package.json` scripts.
- `moon run verify` runs every check. CI (`.github/workflows/ci.yml`) runs it on each pull request and on each push to `main`. The `moon run verify` and `semantic` checks are required to merge.
- Each Node dependency comes from the `catalog:` in `pnpm-workspace.yaml`.

## Skills

Skills live in [`.agents/skills`](.agents/skills) (symlinked from `.claude/skills`).

- Any change that will be merged uses `$implement`, at every step of that task; merging uses `$integrate`; pull request bodies use `$pr`; multi-PR work uses `$gh-stack`.
- Before opening/merging code changes, run `$no-comments` (Comment Sicko), cross-provider `$code-review`, and `$razor`. Documentation-only PRs use `$doc-review` and `$unslop`.
- Stateful behavior uses `$model-with-state-machines`; tests and evidence use `$testing` and `$tdd`; TypeScript design uses `$typescript-best-practices`.
- The `principle-*` skills are not offered automatically: read a principle's `SKILL.md` by its path before citing it.
