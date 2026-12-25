import type { InjectionKey, Ref, ShallowRef } from "vue";
import type { PartElements } from "../shared/context.js";
import type { useJokiTooltip } from "./use-joki-tooltip.js";

type Tooltip = ReturnType<typeof useJokiTooltip>;

export interface TooltipFamily {
  readonly elements: PartElements;
  readonly triggerElement: ShallowRef<HTMLElement | null>;
  readonly open: Readonly<Ref<boolean>>;
  readonly present: Readonly<Ref<boolean>>;
  readonly instant: Readonly<Ref<boolean>>;
  readonly trigger: Tooltip["trigger"] & { readonly id: string };
  readonly content: Tooltip["content"];
  readonly inspectTrigger: (el: HTMLElement | null) => void;
}

export const TOOLTIP: InjectionKey<TooltipFamily> = Symbol("joki-tooltip");
export const IN_TOOLTIP_CONTENT: InjectionKey<boolean> = Symbol("joki-tooltip-content");

export function mergeIdTokens(first: unknown, second: string | undefined): string | undefined {
  const existing = typeof first === "string" ? first.trim() : "";
  if (second === undefined) return existing !== "" ? existing : undefined;
  if (existing === "") return second;
  const tokens = existing.split(/\s+/);
  return tokens.includes(second) ? existing : `${existing} ${second}`;
}
