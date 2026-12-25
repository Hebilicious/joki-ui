import type { InjectionKey, Ref } from "vue";
import type { PartElements } from "../shared/context.js";
import type { useJokiHoverCard } from "./use-joki-hover-card.js";

export type HoverCardOpenChangeReason =
  | "trigger-hover"
  | "trigger-focus"
  | "hover-leave"
  | "focus-out"
  | "escape-key"
  | "outside-press"
  | "window-blur"
  | "imperative";

type HoverCard = ReturnType<typeof useJokiHoverCard>;

export interface HoverCardFamily {
  readonly elements: PartElements;
  readonly open: Ref<boolean>;
  readonly dismiss: (reason: HoverCardOpenChangeReason) => void;
  readonly trigger: HoverCard["trigger"] & { readonly id: string };
  readonly panel: HoverCard["panel"];
}

export const HOVER_CARD: InjectionKey<HoverCardFamily> = Symbol("joki-hover-card");
