import type { InjectionKey } from "vue";

/** Values are unique across the whole tree, including collapsed branches. */
export interface TreeItemData {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
  readonly children?: readonly TreeItemData[] | undefined;
}

export type TreeValue<Multiple extends boolean = boolean> =
  boolean extends Multiple
    ? string | string[] | null
    : Multiple extends true
      ? string[]
      : string | null;

export type TreeModelInput<Multiple extends boolean = boolean> =
  boolean extends Multiple
    ? string | readonly string[] | null
    : Multiple extends true
      ? readonly string[]
      : string | null;

interface Tree {
  readonly current: string | null | undefined;
  readonly stop: string | undefined;
  selected(value: string): boolean;
  expanded(value: string): boolean;
  focus(value: string): void;
  press(item: TreeItemData): void;
}

export const TREE: InjectionKey<Tree> = Symbol("joki-tree");
