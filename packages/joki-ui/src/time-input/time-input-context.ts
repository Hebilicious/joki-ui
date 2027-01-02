import type { InjectionKey } from "vue";
import {
  createSegmentedInputController,
  type DateInputSegmentData,
  type DateInputSegmentType,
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
export type TimeInputValueChangeReason = SegmentedValueChangeReason;
export type TimeInputChangeOptions = SegmentedChangeOptions;
export type TimeInputValueChangeDetails = SegmentedValueChangeDetails;
export type TimeInputState = SegmentedInputState;
export type TimeInputSegmentData = DateInputSegmentData;
export type TimeInputSegmentType = DateInputSegmentType;
export type TimeInputSegmentState = SegmentedSegmentState;
export type TimeInputPublicApi = SegmentedInputPublicApi;
export type TimeInputController = SegmentedInputController<"TimeInputController">;

export const TIME_INPUT: InjectionKey<SegmentedInputFamily> = Symbol("joki-time-input");

export function createTimeInputController(): TimeInputController {
  return createSegmentedInputController<"TimeInputController">();
}
