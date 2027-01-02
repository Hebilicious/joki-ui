import {
  JokiCalendar,
  JokiCarousel,
  JokiColorPicker,
  JokiDateInput,
  JokiDatePicker,
  JokiFileInput,
  JokiListbox,
  JokiOtpInput,
  JokiPagination,
  JokiPasswordInput,
  JokiResizable,
  JokiScrollArea,
  JokiStepper,
  JokiTimeInput,
  JokiTokenInput,
  createCalendarController,
  createCarouselController,
  createColorPickerController,
  createDateInputController,
  createDatePickerController,
  createFileInputController,
  createListboxController,
  createOtpInputController,
  createPaginationController,
  createPasswordInputController,
  createResizableController,
  createScrollAreaController,
  createStepperController,
  createTimeInputController,
  createTokenInputController,
  type CalendarPublicApi,
  type CarouselPublicApi,
  type ColorPickerPublicApi,
  type DateInputController,
  type DateInputPublicApi,
  type DatePickerPublicApi,
  type FileInputPublicApi,
  type ListboxPublicApi,
  type OtpInputPublicApi,
  type PaginationPublicApi,
  type PasswordInputPublicApi,
  type ResizablePublicApi,
  type ScrollAreaPublicApi,
  type StepperPublicApi,
  type TimeInputController,
  type TimeInputPublicApi,
  type TokenInputPublicApi,
} from "../../src/index.js";

type PropsOf<C> = C extends abstract new (...args: any) => { readonly $props: infer P }
  ? P
  : C extends (props: infer P, ...args: any) => any
    ? P
    : never;
type AssertTrue<T extends true> = T;
type IsExact<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const calendar = createCalendarController();
const carousel = createCarouselController();
const colorPicker = createColorPickerController();
const dateInput = createDateInputController();
const datePicker = createDatePickerController();
const fileInput = createFileInputController();
const listbox = createListboxController();
const otpInput = createOtpInputController();
const pagination = createPaginationController();
const passwordInput = createPasswordInputController();
const resizable = createResizableController();
const scrollArea = createScrollAreaController();
const stepper = createStepperController();
const timeInput = createTimeInputController();
const tokenInput = createTokenInputController();

export const validControllerProps = {
  calendar: { controller: calendar } satisfies Partial<PropsOf<typeof JokiCalendar>>,
  carousel: { controller: carousel } satisfies Partial<PropsOf<typeof JokiCarousel>>,
  colorPicker: { controller: colorPicker } satisfies Partial<PropsOf<typeof JokiColorPicker>>,
  dateInput: { controller: dateInput } satisfies Partial<PropsOf<typeof JokiDateInput>>,
  datePicker: { controller: datePicker } satisfies Partial<PropsOf<typeof JokiDatePicker>>,
  fileInput: { controller: fileInput } satisfies Partial<PropsOf<typeof JokiFileInput>>,
  listbox: { controller: listbox } satisfies Partial<PropsOf<typeof JokiListbox>>,
  otpInput: { controller: otpInput } satisfies Partial<PropsOf<typeof JokiOtpInput>>,
  pagination: { controller: pagination } satisfies Partial<PropsOf<typeof JokiPagination>>,
  passwordInput: { controller: passwordInput } satisfies Partial<PropsOf<typeof JokiPasswordInput>>,
  resizable: { controller: resizable } satisfies Partial<PropsOf<typeof JokiResizable>>,
  scrollArea: { controller: scrollArea } satisfies Partial<PropsOf<typeof JokiScrollArea>>,
  stepper: { controller: stepper } satisfies Partial<PropsOf<typeof JokiStepper>>,
  timeInput: { controller: timeInput } satisfies Partial<PropsOf<typeof JokiTimeInput>>,
  tokenInput: { controller: tokenInput } satisfies Partial<PropsOf<typeof JokiTokenInput>>,
};

export function assertStructuralObjectsRejected(apis: {
  calendar: CalendarPublicApi;
  carousel: CarouselPublicApi;
  colorPicker: ColorPickerPublicApi;
  dateInput: DateInputPublicApi;
  datePicker: DatePickerPublicApi;
  fileInput: FileInputPublicApi;
  listbox: ListboxPublicApi;
  otpInput: OtpInputPublicApi;
  pagination: PaginationPublicApi;
  passwordInput: PasswordInputPublicApi;
  resizable: ResizablePublicApi;
  scrollArea: ScrollAreaPublicApi;
  stepper: StepperPublicApi;
  timeInput: TimeInputPublicApi;
  tokenInput: TokenInputPublicApi;
}): void {
  const plainCalendar: CalendarPublicApi = {
    getValue: () => null,
    setValue: () => false,
    getMonth: () => "2026-01",
    setMonth: () => false,
    previous: () => false,
    next: () => false,
    focus: () => {},
  };
  const plainListbox: ListboxPublicApi = {
    focus: () => {},
    clear: () => false,
    selectAll: () => false,
  };
  void [plainCalendar, plainListbox];

  // @ts-expect-error structural object cannot satisfy JokiCalendar's controller prop
  const c1: Partial<PropsOf<typeof JokiCalendar>> = { controller: apis.calendar };
  // @ts-expect-error structural object cannot satisfy JokiCarousel's controller prop
  const c2: Partial<PropsOf<typeof JokiCarousel>> = { controller: apis.carousel };
  // @ts-expect-error structural object cannot satisfy JokiColorPicker's controller prop
  const c3: Partial<PropsOf<typeof JokiColorPicker>> = { controller: apis.colorPicker };
  // @ts-expect-error structural object cannot satisfy JokiDateInput's controller prop
  const c4: Partial<PropsOf<typeof JokiDateInput>> = { controller: apis.dateInput };
  // @ts-expect-error structural object cannot satisfy JokiDatePicker's controller prop
  const c5: Partial<PropsOf<typeof JokiDatePicker>> = { controller: apis.datePicker };
  // @ts-expect-error structural object cannot satisfy JokiFileInput's controller prop
  const c6: Partial<PropsOf<typeof JokiFileInput>> = { controller: apis.fileInput };
  // @ts-expect-error structural object cannot satisfy JokiListbox's controller prop
  const c7: Partial<PropsOf<typeof JokiListbox>> = { controller: apis.listbox };
  // @ts-expect-error structural object cannot satisfy JokiOtpInput's controller prop
  const c8: Partial<PropsOf<typeof JokiOtpInput>> = { controller: apis.otpInput };
  // @ts-expect-error structural object cannot satisfy JokiPagination's controller prop
  const c9: Partial<PropsOf<typeof JokiPagination>> = { controller: apis.pagination };
  // @ts-expect-error structural object cannot satisfy JokiPasswordInput's controller prop
  const c10: Partial<PropsOf<typeof JokiPasswordInput>> = { controller: apis.passwordInput };
  // @ts-expect-error structural object cannot satisfy JokiResizable's controller prop
  const c11: Partial<PropsOf<typeof JokiResizable>> = { controller: apis.resizable };
  // @ts-expect-error structural object cannot satisfy JokiScrollArea's controller prop
  const c12: Partial<PropsOf<typeof JokiScrollArea>> = { controller: apis.scrollArea };
  // @ts-expect-error structural object cannot satisfy JokiStepper's controller prop
  const c13: Partial<PropsOf<typeof JokiStepper>> = { controller: apis.stepper };
  // @ts-expect-error structural object cannot satisfy JokiTimeInput's controller prop
  const c14: Partial<PropsOf<typeof JokiTimeInput>> = { controller: apis.timeInput };
  // @ts-expect-error structural object cannot satisfy JokiTokenInput's controller prop
  const c15: Partial<PropsOf<typeof JokiTokenInput>> = { controller: apis.tokenInput };
  void [c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12, c13, c14, c15];
}

export function assertCrossFamilyRejected(): void {
  // @ts-expect-error DatePickerController is not assignable to JokiCalendar's controller prop
  const x1: Partial<PropsOf<typeof JokiCalendar>> = { controller: datePicker };
  // @ts-expect-error PaginationController is not assignable to JokiCarousel's controller prop
  const x2: Partial<PropsOf<typeof JokiCarousel>> = { controller: pagination };
  // @ts-expect-error OtpInputController is not assignable to JokiColorPicker's controller prop
  const x3: Partial<PropsOf<typeof JokiColorPicker>> = { controller: otpInput };
  // @ts-expect-error TimeInputController is not assignable to JokiDateInput's controller prop
  const x4: Partial<PropsOf<typeof JokiDateInput>> = { controller: timeInput };
  // @ts-expect-error CalendarController is not assignable to JokiDatePicker's controller prop
  const x5: Partial<PropsOf<typeof JokiDatePicker>> = { controller: calendar };
  // @ts-expect-error PasswordInputController is not assignable to JokiFileInput's controller prop
  const x6: Partial<PropsOf<typeof JokiFileInput>> = { controller: passwordInput };
  // @ts-expect-error StepperController is not assignable to JokiListbox's controller prop
  const x7: Partial<PropsOf<typeof JokiListbox>> = { controller: stepper };
  // @ts-expect-error ColorPickerController is not assignable to JokiOtpInput's controller prop
  const x8: Partial<PropsOf<typeof JokiOtpInput>> = { controller: colorPicker };
  // @ts-expect-error CarouselController is not assignable to JokiPagination's controller prop
  const x9: Partial<PropsOf<typeof JokiPagination>> = { controller: carousel };
  // @ts-expect-error FileInputController is not assignable to JokiPasswordInput's controller prop
  const x10: Partial<PropsOf<typeof JokiPasswordInput>> = { controller: fileInput };
  // @ts-expect-error ScrollAreaController is not assignable to JokiResizable's controller prop
  const x11: Partial<PropsOf<typeof JokiResizable>> = { controller: scrollArea };
  // @ts-expect-error ResizableController is not assignable to JokiScrollArea's controller prop
  const x12: Partial<PropsOf<typeof JokiScrollArea>> = { controller: resizable };
  // @ts-expect-error ListboxController is not assignable to JokiStepper's controller prop
  const x13: Partial<PropsOf<typeof JokiStepper>> = { controller: listbox };
  // @ts-expect-error DateInputController is not assignable to JokiTimeInput's controller prop
  const x14: Partial<PropsOf<typeof JokiTimeInput>> = { controller: dateInput };
  // @ts-expect-error OtpInputController is not assignable to JokiTokenInput's controller prop
  const x15: Partial<PropsOf<typeof JokiTokenInput>> = { controller: otpInput };
  void [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11, x12, x13, x14, x15];
}

type DateFocusParam = Parameters<DateInputController["focus"]>[0];
type TimeFocusParam = Parameters<TimeInputController["focus"]>[0];

export type SegmentedFocusAssertions = [
  AssertTrue<IsExact<DateFocusParam, "year" | "month" | "day" | "hour" | "minute" | "second" | "dayPeriod" | (string & {}) | undefined>>,
  AssertTrue<IsExact<TimeFocusParam, "year" | "month" | "day" | "hour" | "minute" | "second" | "dayPeriod" | (string & {}) | undefined>>,
];
