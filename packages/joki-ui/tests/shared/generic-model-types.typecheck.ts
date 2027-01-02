import type { TreeItemData } from "../../src/index.js";
import JokiCalendar from "../../src/calendar/JokiCalendar.vue";
import JokiDatePicker from "../../src/date-picker/JokiDatePicker.vue";
import JokiListbox from "../../src/listbox/JokiListbox.vue";
import JokiSlider from "../../src/slider/JokiSlider.vue";
import JokiTree from "../../src/tree/JokiTree.vue";

type ComponentPropsOf<C> = C extends new (...args: never[]) => { readonly $props: infer P }
  ? P
  : C extends (props: infer P, ...args: never[]) => unknown
    ? P
    : never;

type CalendarSingleProps = ComponentPropsOf<typeof JokiCalendar<"single">>;
type CalendarRangeProps = ComponentPropsOf<typeof JokiCalendar<"range">>;
type DatePickerSingleProps = ComponentPropsOf<typeof JokiDatePicker<"single">>;
type DatePickerRangeProps = ComponentPropsOf<typeof JokiDatePicker<"range">>;
type ListboxSingleProps = ComponentPropsOf<typeof JokiListbox<false>>;
type ListboxMultiProps = ComponentPropsOf<typeof JokiListbox<true>>;
type SliderLiteralProps = ComponentPropsOf<typeof JokiSlider<10>>;
type SliderTupleProps = ComponentPropsOf<typeof JokiSlider<[10, 20]>>;

interface FileNode extends TreeItemData {
  readonly icon: string;
  readonly children?: readonly FileNode[];
}
interface NonRecursiveNode extends TreeItemData {
  readonly icon: string;
  readonly children?: readonly TreeItemData[];
}
type TreeSingleProps = ComponentPropsOf<typeof JokiTree<FileNode, false>>;
type TreeMultiProps = ComponentPropsOf<typeof JokiTree<FileNode, true>>;
// @ts-expect-error children without required custom fields cannot satisfy recursive Item constraint
export type BadTreeProps = ComponentPropsOf<typeof JokiTree<NonRecursiveNode, false>>;

export const badCalendarSingle: CalendarSingleProps = {
  // @ts-expect-error range tuple is not assignable to default single mode
  modelValue: ["2026-01-01", "2026-01-02"],
};
export const badCalendarRange: CalendarRangeProps = {
  mode: "range",
  // @ts-expect-error single ISO date is not assignable to range mode
  modelValue: "2026-01-01",
};
export const badPickerSingle: DatePickerSingleProps = {
  // @ts-expect-error range tuple is not assignable to default single mode
  modelValue: ["2026-01-01", "2026-01-02"],
};
export const badPickerRange: DatePickerRangeProps = {
  mode: "range",
  // @ts-expect-error single ISO date is not assignable to range mode
  modelValue: "2026-01-01",
};
export const badListboxSingle: ListboxSingleProps = {
  // @ts-expect-error array is not assignable to single listbox modelValue
  modelValue: ["a"],
};
export const badListboxSingleUpdate: ListboxSingleProps = {
  // @ts-expect-error non-nullable string handler rejects string | null
  "onUpdate:modelValue": (_value: string) => {},
};
export const badListboxMulti: ListboxMultiProps = {
  multiple: true,
  // @ts-expect-error single string is not assignable to multiple listbox modelValue
  modelValue: "a",
};
export const badSliderLiteral: SliderLiteralProps = {
  modelValue: 10,
  // @ts-expect-error literal 10 handler rejects widened number emission
  "onUpdate:modelValue": (_value: 10) => {},
};
export const badSliderTuple: SliderTupleProps = {
  modelValue: [10, 20],
  // @ts-expect-error fixed tuple handler rejects widened number[] emission
  "onUpdate:modelValue": (_value: [10, 20]) => {},
};
export const badTreeSingle: TreeSingleProps = {
  items: [],
  // @ts-expect-error array is not assignable to single tree modelValue
  modelValue: ["a"],
};
export const badTreeMulti: TreeMultiProps = {
  items: [],
  multiple: true,
  // @ts-expect-error single string is not assignable to multiple tree modelValue
  modelValue: "a",
};
