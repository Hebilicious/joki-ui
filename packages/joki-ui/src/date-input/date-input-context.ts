import type { InjectionKey } from "vue";
import {
  createSegmentedInputController,
  type SegmentedChangeOptions,
  type SegmentedInputController,
  type SegmentedInputFamily,
  type SegmentedInputPublicApi,
  type SegmentedInputState,
  type SegmentedSegmentState,
  type SegmentedValueChangeDetails,
  type SegmentedValueChangeReason,
} from "../shared/segmented-date-time/index.js";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type DateInputValueChangeReason = SegmentedValueChangeReason;
export type DateInputChangeOptions = SegmentedChangeOptions;
export type DateInputValueChangeDetails = SegmentedValueChangeDetails;
export type DateInputState = SegmentedInputState;
export type DateInputSegmentState = SegmentedSegmentState;
export type DateInputPublicApi = SegmentedInputPublicApi;
export type DateInputController = SegmentedInputController<"DateInputController">;

export const DATE_INPUT: InjectionKey<SegmentedInputFamily> = Symbol("joki-date-input");

export function createDateInputController(): DateInputController {
  return createSegmentedInputController<"DateInputController">();
}
