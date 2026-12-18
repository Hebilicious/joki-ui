import { setup, types } from "xstate";

import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";

export interface TreeNode {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly children?: readonly TreeNode[];
}

export const TREE_ITEMS: readonly TreeNode[] = [
  {
    value: "src",
    label: "Source",
    children: [
      { value: "lib", label: "Library", children: [{ value: "js", label: "Main" }] },
      { value: "test", label: "Tests" },
    ],
  },
  { value: "docs", label: "Docs", children: [{ value: "intro", label: "Intro" }] },
  { value: "lock", label: "Locked", disabled: true },
  { value: "readme", label: "Readme" },
];

export interface VisibleRow {
  readonly item: TreeNode;
  readonly parent: VisibleRow | undefined;
}

export function visibleRows(expanded: readonly string[]): VisibleRow[] {
  const result: VisibleRow[] = [];
  function visit(items: readonly TreeNode[], parent?: VisibleRow) {
    for (const item of items) {
      const row = { item, parent };
      result.push(row);
      if (item.children && expanded.includes(item.value)) visit(item.children, row);
    }
  }
  visit(TREE_ITEMS);
  return result;
}

export function tabStopOf(expanded: readonly string[], active: string | undefined, selection: string | null): string {
  const rows = visibleRows(expanded);
  return (
    rows.find((row) => row.item.value === active)?.item.value ??
    rows.find((row) => row.item.value === selection)?.item.value ??
    rows[0]!.item.value
  );
}

function recoverAfterCollapse(
  previousExpanded: readonly string[],
  nextExpanded: readonly string[],
  active: string | undefined,
): string | undefined {
  const previous = visibleRows(previousExpanded);
  const next = visibleRows(nextExpanded);
  let row = previous.find((entry) => entry.item.value === active);
  if (!row || next.some((entry) => entry.item.value === active)) return active;
  while (row && !next.some((entry) => entry.item.value === row?.item.value)) row = row.parent;
  return row?.item.value ?? next[0]?.item.value;
}

export function sortExpanded(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

function stepRow(expanded: readonly string[], active: string, step: RovingStep): string {
  const rows = visibleRows(expanded);
  const index = rows.findIndex((row) => row.item.value === active);
  const next = moveIndex(index, step, rows.length, false);
  return rows[next]?.item.value ?? active;
}

export interface TreeModelContext {
  readonly active: string | undefined;
  readonly expanded: readonly string[];
  readonly selection: string | null;
}

/**
 * Behavioral specification for a rendered `<JokiTree>` with controlled `v-model` and `v-model:expanded`.
 *
 * Models the key contract from `tree-machine.ts` and `JokiTree.vue`:
 * - The roving tab stop survives leaving the tree (`BLUR`), so re-entering lands back on the last item.
 * - An external collapse (`EXTERNAL_COLLAPSE`) that hides the active item recovers to its closest visible
 *   ancestor; DOM focus moves ONLY when the tree currently owns focus (`focused`), and NEVER steals focus
 *   when focus is outside the tree (`outside`).
 * - ArrowRight expands a closed branch or enters an open branch; ArrowLeft collapses an open branch or
 *   moves to the parent; `*` expands sibling branches; Enter selects and toggles branches; Space selects
 *   only; disabled items take focus without changing selection.
 */
export const treeModel = setup({
  schemas: {
    context: types<TreeModelContext>(),
    events: {
      FOCUS_STOP: types<{}>(),
      BLUR: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      ENTER: types<{}>(),
      SPACE: types<{}>(),
      EXPAND_SIBLINGS: types<{}>(),
      EXTERNAL_COLLAPSE: types<{}>(),
      EXTERNAL_EXPAND_DEEP: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiTreeWidget" as const,
  initial: "outside",
  context: { active: undefined, expanded: [], selection: null },
  states: {
    outside: {
      on: {
        FOCUS_STOP: ({ context }) => ({
          target: "focused",
          context: {
            ...context,
            active: tabStopOf(context.expanded, context.active, context.selection),
          },
        }),
        EXTERNAL_COLLAPSE: ({ context }) => ({
          context: {
            ...context,
            expanded: [],
            active: recoverAfterCollapse(context.expanded, [], context.active),
          },
        }),
        EXTERNAL_EXPAND_DEEP: ({ context }) => {
          const next = sortExpanded(["src", "lib"]);
          return {
            context: {
              ...context,
              expanded: next,
              active: recoverAfterCollapse(context.expanded, next, context.active),
            },
          };
        },
      },
    },
    focused: {
      on: {
        BLUR: () => ({ target: "outside" }),
        ARROW_DOWN: ({ context }) => ({
          context: { ...context, active: stepRow(context.expanded, context.active!, 1) },
        }),
        ARROW_UP: ({ context }) => ({
          context: { ...context, active: stepRow(context.expanded, context.active!, -1) },
        }),
        HOME: ({ context }) => ({
          context: { ...context, active: stepRow(context.expanded, context.active!, "first") },
        }),
        END: ({ context }) => ({
          context: { ...context, active: stepRow(context.expanded, context.active!, "last") },
        }),
        ARROW_RIGHT: ({ context }) => {
          const rows = visibleRows(context.expanded);
          const index = rows.findIndex((row) => row.item.value === context.active);
          const row = rows[index];
          if (!row?.item.children?.length) return {};
          if (!context.expanded.includes(row.item.value)) {
            return {
              context: { ...context, expanded: sortExpanded([...context.expanded, row.item.value]) },
            };
          }
          return {
            context: { ...context, active: rows[index + 1]?.item.value ?? context.active },
          };
        },
        ARROW_LEFT: ({ context }) => {
          const rows = visibleRows(context.expanded);
          const row = rows.find((entry) => entry.item.value === context.active);
          if (!row) return {};
          if (row.item.children?.length && context.expanded.includes(row.item.value)) {
            return {
              context: {
                ...context,
                expanded: context.expanded.filter((value) => value !== row.item.value),
              },
            };
          }
          if (row.parent) {
            return { context: { ...context, active: row.parent.item.value } };
          }
          return {};
        },
        ENTER: ({ context }) => {
          const rows = visibleRows(context.expanded);
          const row = rows.find((entry) => entry.item.value === context.active);
          if (!row || row.item.disabled) return {};
          const nextExpanded = row.item.children?.length
            ? context.expanded.includes(row.item.value)
              ? context.expanded.filter((value) => value !== row.item.value)
              : sortExpanded([...context.expanded, row.item.value])
            : context.expanded;
          return {
            context: { ...context, selection: row.item.value, expanded: nextExpanded },
          };
        },
        SPACE: ({ context }) => {
          const rows = visibleRows(context.expanded);
          const row = rows.find((entry) => entry.item.value === context.active);
          if (!row || row.item.disabled) return {};
          return { context: { ...context, selection: row.item.value } };
        },
        EXPAND_SIBLINGS: ({ context }) => {
          const rows = visibleRows(context.expanded);
          const parent = rows.find((row) => row.item.value === context.active)?.parent;
          const siblings = rows.filter(
            (entry) => entry.parent === parent && entry.item.children?.length && !entry.item.disabled,
          );
          return {
            context: {
              ...context,
              expanded: sortExpanded([...context.expanded, ...siblings.map((entry) => entry.item.value)]),
            },
          };
        },
        EXTERNAL_COLLAPSE: ({ context }) => ({
          context: {
            ...context,
            expanded: [],
            active: recoverAfterCollapse(context.expanded, [], context.active),
          },
        }),
        EXTERNAL_EXPAND_DEEP: ({ context }) => {
          const next = sortExpanded(["src", "lib"]);
          return {
            context: {
              ...context,
              expanded: next,
              active: recoverAfterCollapse(context.expanded, next, context.active),
            },
          };
        },
      },
    },
  },
});
