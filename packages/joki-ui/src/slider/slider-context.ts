import type { InjectionKey } from "vue";
import type { FieldControlBinding } from "../field/field-context.js";
import type { SliderOrientation, SliderShape, SliderValue, SliderValueInput } from "./slider-values.js";

export type { SliderOrientation, SliderShape, SliderValue, SliderValueInput };

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type SliderValueChangeReason =
  | "track-press"
  | "drag"
  | "step-key"
  | "accessibility-adjust"
  | "reset"
  | (string & {});

export interface SliderValueChangeDetails {
  readonly reason: SliderValueChangeReason;
  readonly thumb: number | null;
  readonly event: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface SliderValueCommitDetails {
  readonly reason: SliderValueChangeReason;
  readonly thumb: number | null;
  readonly event: Event | undefined;
}

export interface SliderValueLabelDetails {
  readonly formatted: string;
  readonly percent: number;
  readonly min: number;
  readonly max: number;
  readonly index: number;
}

export interface JokiSliderContext {
  readonly value: () => SliderValue;
  readonly isRange: () => boolean;
  readonly orientation: () => SliderOrientation;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly dragging: () => boolean;
  readonly formattedValue: () => string;
  readonly control: () => Record<string, unknown>;
  readonly track: () => Record<string, unknown>;
  readonly rangeAttrs: () => Record<string, unknown>;
  readonly valueAttrs: () => Record<string, unknown>;
  readonly thumbField: () => FieldControlBinding | null;
  thumbValue(index: number): number;
  thumbPercent(index: number): number;
  thumbAttrs(index: number): Record<string, unknown>;
  thumbInputAttrs(index: number, fieldAttrs?: Record<string, unknown>): Record<string, unknown>;
  registerTrack(el: HTMLElement | null): void;
  registerThumbInput(index: number, el: HTMLInputElement | null): void;
}

export const SLIDER: InjectionKey<JokiSliderContext> = Symbol("joki-slider");
