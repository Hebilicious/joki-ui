import type {
  AsyncOptionsConfig,
  AsyncOptionsPage,
  AsyncOptionsResult,
  ColorFormat,
  ColorGamut,
  ComboboxValue,
  DatePickerDismissReason,
  FileRejectionReason,
  HoverWarmGroupOptions,
  InputModelModifiers,
  JokiDialog,
  JokiPopover,
  JokiTabs,
  JokiTextarea,
  JokiTimeInputSegment,
  ListboxModelInput,
  MenuActionHandler,
  PlacementAlign,
  PlacementOptions,
  SelectItemData,
  SliderShape,
  SliderValueInput,
  TimeInputSegmentData,
  TimeInputSegmentType,
  ToastDismissReason,
  TreeModelInput,
  TreeValue,
  TriggerDefinitionBase,
} from "../../src/index.js";
import type { Color } from "../../src/color/index.js";

type PropsOf<C extends abstract new (...args: any) => { $props: unknown }> = InstanceType<C>["$props"];

export const placementCheck: PlacementOptions = {
  side: undefined,
  align: undefined,
  offset: undefined,
  padding: undefined,
  strategy: undefined,
};

export const warmGroupOptionsCheck: HoverWarmGroupOptions = {
  windowMs: undefined,
  now: undefined,
};

export const asyncConfigCheck: AsyncOptionsConfig = {
  debounce: undefined,
  immediate: undefined,
  minLength: undefined,
};

export const modifiersCheck: InputModelModifiers = { trim: undefined };
export const asyncPageCheck: AsyncOptionsPage<string> = { items: ["a"], hasMore: undefined };
export const toastDismissReasonCheck: ToastDismissReason = "custom-reason";
export const datePickerDismissReasonCheck: DatePickerDismissReason = "custom-reason";
export const fileRejectionReasonCheck: FileRejectionReason = "custom-reason";

// @ts-expect-error null is reserved for empty selection in JokiSelect
export type RejectNullSelectItem = SelectItemData<null>;
// @ts-expect-error undefined is reserved for uncontrolled sentinel in JokiSelect
export type RejectUndefinedSelectItem = SelectItemData<undefined>;

export function verifyReadonlyColor(color: Color): void {
  // @ts-expect-error Color.space is readonly
  color.space = "hsl";
  // @ts-expect-error Color.coords is readonly
  color.coords = [0, 0, 0];
  // @ts-expect-error Color.coords elements are readonly
  color.coords[0] = 0.5;
  // @ts-expect-error Color.alpha is readonly
  color.alpha = 0.5;
}
export const triggerBaseCheck: TriggerDefinitionBase = {
  char: "@",
  boundary: undefined,
  spaces: undefined,
  pattern: undefined,
  maxLength: undefined,
  type: undefined,
  insert: undefined,
};

export const dialogPropsCheck: PropsOf<typeof JokiDialog> = {
  open: undefined,
  defaultOpen: undefined,
};

export const popoverPropsCheck: PropsOf<typeof JokiPopover> = {
  open: undefined,
  defaultOpen: undefined,
  placement: undefined,
  role: undefined,
  focusOnOpen: undefined,
};

export const tabsPropsCheck: PropsOf<typeof JokiTabs> = {
  modelValue: undefined,
  defaultValue: undefined,
  orientation: undefined,
  activation: undefined,
  loop: undefined,
  hiddenUntilFound: undefined,
};

export const textareaPropsCheck: PropsOf<typeof JokiTextarea> = {
  modelModifiers: modifiersCheck,
  autoResize: undefined,
  disabled: undefined,
  readonly: undefined,
  required: undefined,
  submitOn: undefined,
};

export type ExportedTypesCheck = [
  ComboboxValue,
  PlacementAlign,
  ColorFormat,
  ColorGamut,
  ListboxModelInput<false>,
  SliderShape<number>,
  SliderValueInput,
  TreeValue<false>,
  TreeModelInput<true>,
  TimeInputSegmentType,
  TimeInputSegmentData,
  PropsOf<typeof JokiTimeInputSegment>["segment"],
  AsyncOptionsResult<string>,
];

export const menuActionHandlersCheck: readonly MenuActionHandler[] = [
  () => {},
  () => 123,
  () => true,
  () => "done",
  async () => ({ ok: true }),
];
