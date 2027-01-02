import { markRaw, shallowRef, toRaw, type ComputedRef, type InjectionKey, type ShallowRef } from "vue";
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

export interface PaginationPublicApi {
  readonly getPage: () => number;
  readonly getPageCount: () => number;
  readonly setPage: (page: number) => boolean;
  readonly next: () => boolean;
  readonly previous: () => boolean;
  readonly first: () => boolean;
  readonly last: () => boolean;
}

export const PAGINATION: InjectionKey<PaginationFamily> = Symbol("joki-pagination");

declare const PAGINATION_CONTROLLER_BRAND: unique symbol;

export interface PaginationController extends PaginationPublicApi {
  readonly [PAGINATION_CONTROLLER_BRAND]: true;
}

const paginationControllers = new WeakMap<
  PaginationController,
  ShallowRef<PaginationPublicApi | null>
>();

export function attachPaginationController(
  controller: PaginationController,
  api: PaginationPublicApi,
): () => void {
  const slot = paginationControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createPaginationController(): PaginationController {
  const api = shallowRef<PaginationPublicApi | null>(null);
  const raw: PaginationPublicApi = {
    getPage: () => api.value?.getPage() ?? 1,
    getPageCount: () => api.value?.getPageCount() ?? 0,
    setPage: (page) => api.value?.setPage(page) ?? false,
    next: () => api.value?.next() ?? false,
    previous: () => api.value?.previous() ?? false,
    first: () => api.value?.first() ?? false,
    last: () => api.value?.last() ?? false,
  };
  const controller = markRaw(raw) as PaginationController;
  paginationControllers.set(controller, api);
  return controller;
}
