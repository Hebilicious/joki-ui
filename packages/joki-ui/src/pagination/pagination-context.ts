import type { ComputedRef, InjectionKey } from "vue";
import type { PaginationRangeItem } from "./pagination-range.js";

export type PaginationStep = "previous" | "next" | "first" | "last";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type PaginationPageChangeReason =
  | "item-press"
  | "previous-press"
  | "next-press"
  | "first-press"
  | "last-press"
  | "imperative"
  | (string & {});

export interface PaginationPageChangeDetails {
  readonly reason: PaginationPageChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface PaginationState {
  readonly page: number;
  readonly pageCount: number;
  readonly pageSize: number;
  readonly items: readonly PaginationRangeItem[];
  readonly disabled: boolean;
}

export interface PaginationLinkState {
  readonly page: number;
  readonly current: boolean;
  readonly disabled: boolean;
}

export interface PaginationStepState {
  readonly page: number;
  readonly disabled: boolean;
}

export interface PaginationFamily {
  readonly page: ComputedRef<number>;
  readonly pageCount: ComputedRef<number>;
  readonly pageSize: ComputedRef<number>;
  readonly items: ComputedRef<readonly PaginationRangeItem[]>;
  readonly disabled: ComputedRef<boolean>;
  readonly hasHref: ComputedRef<boolean>;
  readonly getHref: () => ((page: number) => string) | undefined;
  readonly stepState: (step: PaginationStep) => PaginationStepState;
  readonly pressLink: (page: number, event: MouseEvent, el: HTMLElement | null) => void;
  readonly pressStep: (step: PaginationStep, event: MouseEvent, el: HTMLElement | null) => void;
}

export const PAGINATION: InjectionKey<PaginationFamily> = Symbol("joki-pagination");
