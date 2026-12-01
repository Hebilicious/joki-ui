import type { InjectionKey } from "vue";
import type { useJokiCommand } from "./use-joki-command.js";

type Command = ReturnType<typeof useJokiCommand>;

export interface JokiCommandItemData {
  readonly label: string;
  readonly disabled?: boolean;
}

export interface CommandFamily {
  readonly count: () => number;
  readonly input: Command["input"];
  readonly list: Command["list"];
  item(index: number): ReturnType<Command["item"]>;
}

export const COMMAND: InjectionKey<CommandFamily> = Symbol("joki-command");

/** A group of results: its label's id names it. */
export interface CommandGroup {
  readonly labelId: string;
}

export const COMMAND_GROUP: InjectionKey<CommandGroup> = Symbol("joki-command-group");
