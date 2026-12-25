import type { InjectionKey, ShallowRef } from "vue";
import type { JokiRadioGroup } from "../radio/use-joki-radio-group.js";
import type { SegmentedControlOrientation } from "./indicator-layout.js";

export interface JokiSegmentedControlContext {
  readonly rootEl: Readonly<ShallowRef<HTMLElement | null>>;
  readonly orientation: () => SegmentedControlOrientation;
  readonly value: JokiRadioGroup["value"];
  readonly initial: JokiRadioGroup["initial"];
  readonly disabled: JokiRadioGroup["disabled"];
  readonly focus: JokiRadioGroup["focus"];
  readonly controlOf: JokiRadioGroup["controlOf"];
  readonly registerRadio: JokiRadioGroup["registerRadio"];
  readonly item: JokiRadioGroup["radio"];
  readonly input: JokiRadioGroup["input"];
}

export const SEGMENTED_CONTROL: InjectionKey<JokiSegmentedControlContext> = Symbol("joki-segmented-control");
