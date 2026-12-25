import type { InjectionKey } from "vue";
import type { FieldControlBinding } from "../field/field-context.js";
import type { SliderValueChangeReason } from "./slider-machine.js";
import type { SliderOrientation, SliderValue } from "./slider-values.js";

export type { SliderOrientation, SliderValue, SliderValueChangeReason };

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

export interface SliderDataAttrs {
  readonly "data-orientation": SliderOrientation;
  readonly "data-disabled": "" | undefined;
  readonly "data-readonly": "" | undefined;
  readonly "data-required": "" | undefined;
  readonly "data-dragging": "" | undefined;
}

export interface JokiSliderContext {
  readonly id: string;
  readonly value: () => SliderValue;
  readonly values: () => readonly number[];
  readonly isRange: () => boolean;
  readonly orientation: () => SliderOrientation;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly dragging: () => boolean;
  readonly formattedValue: () => string;
  readonly thumbInputIds: () => string;
  readonly dataAttrs: () => SliderDataAttrs;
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
  focus(index?: number): void;
}

export const SLIDER: InjectionKey<JokiSliderContext> = Symbol("joki-slider");
