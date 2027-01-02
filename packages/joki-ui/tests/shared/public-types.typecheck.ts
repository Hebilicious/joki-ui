import type {
  AsyncOptionsConfig,
  AsyncOptionsResult,
  ColorFormat,
  ColorGamut,
  ComboboxValue,
  HoverWarmGroupMember,
  HoverWarmGroupOptions,
  InputModelModifiers,
  JokiDialog,
  JokiPopover,
  JokiTabs,
  JokiTextarea,
  JokiTimeInputSegment,
  ListboxModelInput,
  ListboxOption,
  MenuActionHandler,
  PlacementAlign,
  PlacementOptions,
  SliderShape,
  SliderValueInput,
  TimeInputSegmentData,
  TimeInputSegmentType,
  TreeModelInput,
  TreeValue,
  TriggerDefinitionBase,
} from "../../src/index.js";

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
export const optionCheck: ListboxOption = { label: "Alpha", disabled: undefined };
export const memberCheck: HoverWarmGroupMember = { close: () => {} };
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
