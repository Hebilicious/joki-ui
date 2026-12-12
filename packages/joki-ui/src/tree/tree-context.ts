import type { InjectionKey } from "vue";

/** Values are unique across the whole tree, including collapsed branches. */
export interface JokiTreeItemData {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly children?: readonly JokiTreeItemData[];
}

interface Tree {
  readonly current: string | null | undefined;
  readonly stop: string | undefined;
  selected(value: string): boolean;
  expanded(value: string): boolean;
  focus(value: string): void;
  press(item: JokiTreeItemData): void;
}

export const TREE: InjectionKey<Tree> = Symbol("joki-tree");
