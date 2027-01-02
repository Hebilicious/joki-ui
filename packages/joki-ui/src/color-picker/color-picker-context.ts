import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { Color } from "./color-convert.js";
import type { ColorGamut } from "./color-gamut.js";
import type { Channel, ColorChannel, ColorPickerSpace } from "./color-picker-channels.js";

export type ColorPickerOrientation = "horizontal" | "vertical";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type ColorPickerValueChangeReason =
  | "track-press"
  | "drag"
  | "step-key"
  | "input-commit"
  | "item-press"
  | "eye-dropper-pick"
  | "reset"
  | "restore"
  | "imperative"
  | (string & {});

export interface ColorPickerValueChangeDetails {
  readonly reason: ColorPickerValueChangeReason;
  readonly event?: Event | undefined;
  readonly color: Color;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface ColorPickerValueCommitDetails {
  readonly reason: ColorPickerValueChangeReason;
  readonly event?: Event | undefined;
  readonly color: Color;
}

export interface ColorPickerChangeOptions {
  readonly reason?: ColorPickerValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface ColorPickerState {
  readonly value: string;
  readonly color: Color;
  readonly space: ColorPickerSpace;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
  readonly outOfGamut: boolean;
}

export interface ColorPickerSliderState extends ColorPickerState {
  readonly channel: ColorChannel;
  readonly channelValue: number;
  readonly orientation: ColorPickerOrientation;
}

export interface ColorPickerSwatchItemState {
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface ColorPickerPublicApi {
  readonly getValue: () => string;
  readonly setValue: (value: string, options?: ColorPickerChangeOptions) => boolean;
  readonly focus: () => void;
}

export interface RegisteredSwatchItem {
  readonly key: string;
  readonly el: Readonly<ShallowRef<HTMLElement | null>>;
  readonly value: () => string;
}

export interface JokiColorPickerSwatchesContext {
  readonly registerItem: (entry: RegisteredSwatchItem) => void;
  readonly isTabStop: (entry: RegisteredSwatchItem) => boolean;
  readonly handleItemFocus: (entry: RegisteredSwatchItem) => void;
  readonly handleItemKeydown: (event: KeyboardEvent, entry: RegisteredSwatchItem) => void;
}

export interface JokiColorPickerContext {
  readonly state: () => ColorPickerState;
  readonly color: () => Color;
  readonly gamut: () => ColorGamut | false;
  readonly rtl: () => boolean;
  readonly resolveAreaAxes: (
    x: ColorChannel | undefined,
    y: ColorChannel | undefined,
  ) => { readonly x: Channel; readonly y: Channel };
  readonly areaAttrs: (x: ColorChannel | undefined, y: ColorChannel | undefined) => Record<string, unknown>;
  readonly areaThumbAttrs: (x: ColorChannel | undefined, y: ColorChannel | undefined) => Record<string, unknown>;
  readonly sliderState: (
    channel: ColorChannel | undefined,
    orientation: ColorPickerOrientation | undefined,
  ) => ColorPickerSliderState;
  readonly sliderAttrs: (
    channel: ColorChannel | undefined,
    orientation: ColorPickerOrientation | undefined,
  ) => Record<string, unknown>;
  readonly sliderThumbAttrs: (
    channel: ColorChannel | undefined,
    orientation: ColorPickerOrientation | undefined,
  ) => Record<string, unknown>;
  readonly inputValue: () => string;
  readonly inputAttrs: () => Record<string, unknown>;
  readonly adoptInputText: (el: HTMLInputElement) => void;
  readonly registerReconcile: (sync: () => void) => () => void;
  readonly channelInputValue: (channel: ColorChannel | undefined) => string;
  readonly channelInputAttrs: (channel: ColorChannel | undefined) => Record<string, unknown>;
  readonly swatchAttrs: () => Record<string, unknown>;
  readonly eyeDropperAttrs: (
    as: PolymorphicAs,
    source: symbol,
    callSiteAttrs?: Record<string, unknown>,
    element?: HTMLElement | null,
  ) => Record<string, unknown>;
  readonly detectEyeDropper: (el: HTMLElement | null) => void;
  readonly cancelEyeDropper: (source: symbol) => void;
  readonly swatchesAttrs: () => Record<string, unknown>;
  readonly isSwatchSelected: (value: string) => boolean;
  readonly chooseSwatch: (value: string, event?: Event) => boolean;
  readonly swatchItemState: (value: string) => ColorPickerSwatchItemState;
  readonly swatchItemAttrs: (value: string, as: PolymorphicAs, tabIndex: number) => Record<string, unknown>;
}

export interface JokiColorPickerAreaContext {
  readonly x: () => ColorChannel | undefined;
  readonly y: () => ColorChannel | undefined;
}

export interface JokiColorPickerSliderContext {
  readonly channel: () => ColorChannel | undefined;
  readonly orientation: () => ColorPickerOrientation;
}

export const COLOR_PICKER: InjectionKey<JokiColorPickerContext> = Symbol("joki-color-picker");
export const COLOR_PICKER_AREA: InjectionKey<JokiColorPickerAreaContext> = Symbol("joki-color-picker-area");
export const COLOR_PICKER_SLIDER: InjectionKey<JokiColorPickerSliderContext> = Symbol("joki-color-picker-slider");
export const COLOR_PICKER_SWATCHES: InjectionKey<JokiColorPickerSwatchesContext> = Symbol("joki-color-picker-swatches");

declare const COLOR_PICKER_CONTROLLER_BRAND: unique symbol;

export interface ColorPickerController extends ColorPickerPublicApi {
  readonly [COLOR_PICKER_CONTROLLER_BRAND]: true;
}

const colorPickerControllers = new WeakMap<ColorPickerController, ShallowRef<ColorPickerPublicApi | null>>();

export function attachColorPickerController(
  controller: ColorPickerController,
  api: ColorPickerPublicApi,
): () => void {
  const slot = colorPickerControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function definedAttrs(attrs: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function createColorPickerController(): ColorPickerController {
  const api = shallowRef<ColorPickerPublicApi | null>(null);
  const raw: ColorPickerPublicApi = {
    getValue: () => api.value?.getValue() ?? "",
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    focus: () => api.value?.focus(),
  };
  const controller = markRaw(raw) as ColorPickerController;
  colorPickerControllers.set(controller, api);
  return controller;
}
