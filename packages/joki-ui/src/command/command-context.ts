import type { InjectionKey } from "vue";
import type { useJokiCommand } from "./use-joki-command.js";

type Command = ReturnType<typeof useJokiCommand>;

export interface CommandItemData {
  readonly label: string;
  readonly disabled?: boolean | undefined;
  /** Page opened when this command is chosen, instead of emitting `select`. */
  readonly page?: string | undefined;
}

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CommandPagesChangeReason = "item-press" | "back" | "escape-key" | (string & {});

export interface CommandPagesChangeDetails {
  readonly reason: CommandPagesChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface CommandInputConnection {
  readonly getQuery: () => string;
  readonly setQuery: (query: string) => void;
  readonly focus: () => void;
}

export interface CommandFamily {
  readonly count: () => number;
  readonly page: () => string | null;
  readonly pages: () => readonly string[];
  readonly connectInput: Command["connectInput"];
  readonly input: Command["input"];
  readonly list: Command["list"];
  item(index: number): ReturnType<Command["item"]>;
}

export const COMMAND: InjectionKey<CommandFamily> = Symbol("joki-command");

export interface CommandGroup {
  readonly labelId: string;
}

export const COMMAND_GROUP: InjectionKey<CommandGroup> = Symbol("joki-command-group");
