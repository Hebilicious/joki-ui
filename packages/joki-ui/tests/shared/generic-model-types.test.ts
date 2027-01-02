import { describe, expectTypeOf, test } from "vite-plus/test";
import type {
  CalendarValue,
  DatePickerValue,
  ISODate,
  ListboxValue,
  TreeItemData,
} from "../../src/index.js";
import type { SliderShape } from "../../src/slider/slider-context.js";
import type { TreeValue } from "../../src/tree/tree-context.js";
import JokiCalendar from "../../src/calendar/JokiCalendar.vue";
import JokiDatePicker from "../../src/date-picker/JokiDatePicker.vue";
import JokiListbox from "../../src/listbox/JokiListbox.vue";
import JokiSlider from "../../src/slider/JokiSlider.vue";
import JokiTree from "../../src/tree/JokiTree.vue";
import GenericModelTypes from "./fixtures/GenericModelTypes.vue";

type ComponentPropsOf<C> = C extends new (...args: never[]) => { readonly $props: infer P }
  ? P
  : C extends (props: infer P, ...args: never[]) => unknown
    ? P
    : never;

describe("generic v-model and event typing", () => {
  test("narrowed value types match single, range, multiple, and scalar/array slider shapes", () => {
    expectTypeOf<CalendarValue<"single">>().toEqualTypeOf<ISODate | null>();
    expectTypeOf<CalendarValue<"range">>().toEqualTypeOf<[ISODate, ISODate] | null>();
    expectTypeOf<CalendarValue<"multiple">>().toEqualTypeOf<ISODate[]>();

    expectTypeOf<DatePickerValue<"single">>().toEqualTypeOf<ISODate | null>();
    expectTypeOf<DatePickerValue<"range">>().toEqualTypeOf<[ISODate, ISODate] | null>();

    expectTypeOf<TreeValue<false>>().toEqualTypeOf<string | null>();
    expectTypeOf<TreeValue<true>>().toEqualTypeOf<string[]>();

    expectTypeOf<ListboxValue<false>>().toEqualTypeOf<string | null>();
    expectTypeOf<ListboxValue<true>>().toEqualTypeOf<string[]>();

    expectTypeOf<SliderShape<10>>().toEqualTypeOf<number>();
    expectTypeOf<SliderShape<number>>().toEqualTypeOf<number>();
    expectTypeOf<SliderShape<readonly [10, 20]>>().toEqualTypeOf<number[]>();
    expectTypeOf<SliderShape<number[]>>().toEqualTypeOf<number[]>();
  });

  test("negative consumer assignments are rejected by the type checker", () => {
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
    }
    type TreeSingleProps = ComponentPropsOf<typeof JokiTree<FileNode, false>>;
    type TreeMultiProps = ComponentPropsOf<typeof JokiTree<FileNode, true>>;

    const goodCalendarSingle: CalendarSingleProps = {
      modelValue: "2026-01-01",
      "onUpdate:modelValue": (_value: ISODate | null) => {},
    };
    const goodCalendarRange: CalendarRangeProps = {
      mode: "range",
      modelValue: ["2026-01-01", "2026-01-02"],
      "onUpdate:modelValue": (_value: [ISODate, ISODate] | null) => {},
    };
    const goodPickerSingle: DatePickerSingleProps = {
      modelValue: "2026-01-01",
      "onUpdate:modelValue": (_value: ISODate | null) => {},
    };
    const goodPickerRange: DatePickerRangeProps = {
      mode: "range",
      modelValue: ["2026-01-01", "2026-01-02"],
      "onUpdate:modelValue": (_value: [ISODate, ISODate] | null) => {},
    };
    const goodListboxSingle: ListboxSingleProps = {
      modelValue: "a",
      "onUpdate:modelValue": (_value: string | null) => {},
    };
    const goodListboxMulti: ListboxMultiProps = {
      multiple: true,
      modelValue: ["a"],
      "onUpdate:modelValue": (_value: string[]) => {},
    };
    const goodSliderLiteral: SliderLiteralProps = {
      modelValue: 10,
      "onUpdate:modelValue": (_value: number) => {},
    };
    const goodSliderTuple: SliderTupleProps = {
      modelValue: [10, 20],
      "onUpdate:modelValue": (_value: number[]) => {},
    };
    const goodTreeSingle: TreeSingleProps = {
      items: [{ value: "a", label: "A", icon: "file" }],
      modelValue: "a",
      "onUpdate:modelValue": (_value: string | null) => {},
    };
    const goodTreeMulti: TreeMultiProps = {
      items: [{ value: "a", label: "A", icon: "file" }],
      multiple: true,
      modelValue: ["a"],
      "onUpdate:modelValue": (_value: string[]) => {},
    };

    const badCalendarSingle: CalendarSingleProps = {
      // @ts-expect-error range tuple is not assignable to default single mode
      modelValue: ["2026-01-01", "2026-01-02"],
    };
    const badCalendarRange: CalendarRangeProps = {
      mode: "range",
      // @ts-expect-error single ISO date is not assignable to range mode
      modelValue: "2026-01-01",
    };
    const badPickerSingle: DatePickerSingleProps = {
      // @ts-expect-error range tuple is not assignable to default single mode
      modelValue: ["2026-01-01", "2026-01-02"],
    };
    const badPickerRange: DatePickerRangeProps = {
      mode: "range",
      // @ts-expect-error single ISO date is not assignable to range mode
      modelValue: "2026-01-01",
    };
    const badListboxSingle: ListboxSingleProps = {
      // @ts-expect-error array is not assignable to single listbox modelValue
      modelValue: ["a"],
    };
    const badListboxSingleUpdate: ListboxSingleProps = {
      // @ts-expect-error non-nullable string handler rejects string | null
      "onUpdate:modelValue": (_value: string) => {},
    };
    const badListboxMulti: ListboxMultiProps = {
      multiple: true,
      // @ts-expect-error single string is not assignable to multiple listbox modelValue
      modelValue: "a",
    };
    const badSliderLiteral: SliderLiteralProps = {
      modelValue: 10,
      // @ts-expect-error literal 10 handler rejects widened number emission
      "onUpdate:modelValue": (_value: 10) => {},
    };
    const badSliderTuple: SliderTupleProps = {
      modelValue: [10, 20],
      // @ts-expect-error fixed tuple handler rejects widened number[] emission
      "onUpdate:modelValue": (_value: [10, 20]) => {},
    };
    const badTreeSingle: TreeSingleProps = {
      items: [],
      // @ts-expect-error array is not assignable to single tree modelValue
      modelValue: ["a"],
    };
    const badTreeMulti: TreeMultiProps = {
      items: [],
      multiple: true,
      // @ts-expect-error single string is not assignable to multiple tree modelValue
      modelValue: "a",
    };

    void [
      GenericModelTypes,
      goodCalendarSingle,
      goodCalendarRange,
      goodPickerSingle,
      goodPickerRange,
      goodListboxSingle,
      goodListboxMulti,
      goodSliderLiteral,
      goodSliderTuple,
      goodTreeSingle,
      goodTreeMulti,
      badCalendarSingle,
      badCalendarRange,
      badPickerSingle,
      badPickerRange,
      badListboxSingle,
      badListboxSingleUpdate,
      badListboxMulti,
      badSliderLiteral,
      badSliderTuple,
      badTreeSingle,
      badTreeMulti,
    ];
  });
});
