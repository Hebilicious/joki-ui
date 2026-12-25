import type { InjectionKey, Ref } from "vue";
import type { PartElements } from "../shared/context.js";
import type { useJokiHoverCard } from "./use-joki-hover-card.js";

type HoverCard = ReturnType<typeof useJokiHoverCard>;

export interface HoverCardFamily {
  readonly elements: PartElements;
  readonly open: Ref<boolean>;
  readonly trigger: HoverCard["trigger"] & { readonly id: string };
  readonly panel: HoverCard["panel"];
}

export const HOVER_CARD: InjectionKey<HoverCardFamily> = Symbol("joki-hover-card");
