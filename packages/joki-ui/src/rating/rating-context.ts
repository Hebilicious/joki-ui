/* Rating context, public types, and score grid helpers.

   The score-part calculation (`ratingItemValues`) and value-change details follow ui-sdk's rating
   primitive (https://github.com/vercel-labs/ui, packages/core/src/components/rating/rating.ts,
   commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc.,
   licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import type { InjectionKey, ShallowRef } from "vue";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type RatingValueChangeReason = "item-press" | "list-navigation" | "reset" | (string & {});

export interface RatingValueChangeDetails {
  readonly reason: RatingValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface RatingValueLabelDetails {
  readonly max: number;
}

export type RatingItemFillState = "empty" | "partial" | "filled";

export interface RatingItemState {
  readonly value: number;
  readonly fill: number;
  readonly state: RatingItemFillState;
  readonly checked: boolean;
  readonly highlighted: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface RegisteredRatingRadio {
  readonly score: () => number;
  readonly control: Readonly<ShallowRef<HTMLButtonElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

export interface RatingFamily {
  readonly focus: () => void;
  readonly value: () => number | null;
  readonly initial: () => number | null;
  readonly highlighted: () => number | null;
  readonly items: () => readonly number[];
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly itemValues: (value: number) => readonly number[];
  readonly itemState: (value: number) => RatingItemState;
  readonly itemAttrs: (value: number) => Record<string, unknown>;
  readonly radioAttrs: (score: number, partIndex: number, parts: number) => Record<string, unknown>;
  readonly inputAttrs: (score: number) => Record<string, unknown>;
  readonly registerRadio: (radio: RegisteredRatingRadio) => void;
}

export const RATING: InjectionKey<RatingFamily> = Symbol("joki-rating");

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
