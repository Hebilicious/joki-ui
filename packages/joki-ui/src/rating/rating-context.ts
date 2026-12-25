/* Rating context, public types, score grid helpers, and external controller.

   The score-part calculation (`ratingItemValues`), controller shape, and value-change details
   follow ui-sdk's rating primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/rating/rating.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { shallowRef, type InjectionKey, type ShallowRef } from "vue";

export type RatingValueChangeReason = "item-press" | "list-navigation" | "reset" | "imperative";

export interface RatingValueChangeDetails {
  readonly reason: RatingValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface RatingChangeOptions {
  readonly reason?: RatingValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export type RatingItemFillState = "empty" | "partial" | "filled";

export interface RatingState {
  readonly value: number | null;
  readonly highlighted: number | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
}

export interface RatingItemState {
  readonly index: number;
  readonly fill: number;
  readonly state: RatingItemFillState;
  readonly checked: boolean;
  readonly highlighted: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface RatingPublicApi {
  readonly getValue: () => number | null;
  readonly setValue: (value: number | null, options?: RatingChangeOptions) => boolean;
  readonly focus: () => void;
}

export interface RegisteredRatingRadio {
  readonly score: () => number;
  readonly control: Readonly<ShallowRef<HTMLButtonElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

export interface RatingFamily extends RatingPublicApi {
  readonly value: () => number | null;
  readonly initial: () => number | null;
  readonly highlighted: () => number | null;
  readonly max: () => number;
  readonly step: () => number;
  readonly items: () => readonly number[];
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly itemValues: (index: number) => readonly number[];
  readonly itemState: (index: number) => RatingItemState;
  readonly itemAttrs: (index: number) => Record<string, unknown>;
  readonly radioAttrs: (score: number, partIndex: number, parts: number) => Record<string, unknown>;
  readonly inputAttrs: (score: number) => Record<string, unknown>;
  readonly registerRadio: (radio: RegisteredRatingRadio) => void;
}

export const RATING: InjectionKey<RatingFamily> = Symbol("joki-rating");

const CONTROLLER_FAMILY = Symbol("joki-rating-controller-family");

export interface RatingController extends RatingPublicApi {
  readonly [CONTROLLER_FAMILY]: { value: RatingFamily | null };
}

export function attachRatingController(controller: RatingController, family: RatingFamily): () => void {
  controller[CONTROLLER_FAMILY].value = family;
  return () => {
    if (controller[CONTROLLER_FAMILY].value === family) {
      controller[CONTROLLER_FAMILY].value = null;
    }
  };
}

export function createRatingController(): RatingController {
  const family = shallowRef<RatingFamily | null>(null);
  return {
    [CONTROLLER_FAMILY]: family,
    getValue: () => family.value?.getValue() ?? null,
    setValue: (value, options) => family.value?.setValue(value, options) ?? false,
    focus: () => {
      family.value?.focus();
    },
  };
}

export function normalizeMax(max = 5): number {
  return typeof max === "number" && Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 5;
}

export function partsPerStar(step = 1): number {
  if (typeof step !== "number" || !Number.isFinite(step) || step <= 0) return 1;
  return Math.max(1, Math.round(1 / step));
}

export function ratingItemValues(index: number, step = 1): number[] {
  const parts = partsPerStar(step);
  return Array.from({ length: parts }, (_, part) => Number((index - 1 + (part + 1) / parts).toFixed(4)));
}
