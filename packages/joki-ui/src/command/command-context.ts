import type { InjectionKey } from "vue";
import type { useJokiCommand } from "./use-joki-command.js";

type Command = ReturnType<typeof useJokiCommand>;

export interface JokiCommandItemData {
  readonly label: string;
  readonly disabled?: boolean;
  /** Page opened when this command is chosen, instead of emitting `select`. */
  readonly page?: string;
}

export interface CommandInputConnection {
  readonly getQuery: () => string;
  readonly setQuery: (query: string) => void;
}

export interface CommandFamily {
  readonly count: () => number;
  readonly page: () => string | null;
  readonly pages: () => readonly string[];
  readonly connectInput: Command["connectInput"];
  readonly registerItemPage: Command["registerItemPage"];
  readonly input: Command["input"];
  readonly list: Command["list"];
  item(index: number): ReturnType<Command["item"]>;
}

export const COMMAND: InjectionKey<CommandFamily> = Symbol("joki-command");

export interface CommandGroup {
  readonly labelId: string;
}

export const COMMAND_GROUP: InjectionKey<CommandGroup> = Symbol("joki-command-group");
