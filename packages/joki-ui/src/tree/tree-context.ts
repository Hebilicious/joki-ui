import type { InjectionKey } from "vue";

/** Values are unique across the whole tree, including collapsed branches. */
export interface TreeItemData {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly children?: readonly TreeItemData[];
}

interface Tree {
  readonly current: string | null | undefined;
  readonly stop: string | undefined;
  selected(value: string): boolean;
  expanded(value: string): boolean;
  focus(value: string): void;
  press(item: TreeItemData): void;
}

export const TREE: InjectionKey<Tree> = Symbol("joki-tree");
