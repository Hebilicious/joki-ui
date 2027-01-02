import { align, attribute, checked, expanded, orientation, resolvedSide, segmentState, side, state } from "./style-hooks.ts";
import type { ComponentDoc } from "./types.ts";

export const datetimeColorCatalog: readonly ComponentDoc[] = [
  {
    slug: "calendar",
    name: "Calendar",
    category: "datetime-color",
    pattern: "Calendar grid",
    summary: "Zero-dependency ISO 8601 calendar grid supporting single, multiple, and range modes, multi-month layouts, unavailable matchers, and Intl localization.",
    parts: [
      "JokiCalendar",
      "JokiCalendarHeading",
      "JokiCalendarPrevious",
      "JokiCalendarNext",
      "JokiCalendarMonthSelect",
      "JokiCalendarYearSelect",
      "JokiCalendarGrid",
      "JokiCalendarWeekdays",
      "JokiCalendarWeekday",
      "JokiCalendarWeeks",
      "JokiCalendarDay",
    ],
    helpers: ["createCalendarController"],
    anatomy: `<JokiCalendar v-model="date" mode="range" :months="2" />`,
    props: [
      { name: "mode", part: "JokiCalendar", type: '"single" | "multiple" | "range"', default: '"single"', description: "Selection mode using ISO YYYY-MM-DD strings." },
      { name: "v-model / defaultValue", part: "JokiCalendar", type: "CalendarValue", description: "Selected date, date array, or [start, end] tuple." },
      { name: "v-model:month / months", part: "JokiCalendar", type: "ISOMonth / number", default: "1", description: "Visible YYYY-MM month and count of side-by-side grids." },
      { name: "min / max / unavailable", part: "JokiCalendar", type: "ISODate / DateMatchers", description: "Bounds and focusable unpickable date matchers." },
      { name: "locale / weekStartsOn", part: "JokiCalendar", type: "string / 0..6", default: "page lang", description: "Intl formatting locale and week start day." },
    ],
    dataAttrs: [
      state("Marks dates in the current selection.", "selected", "unselected"),
      "data-today",
      "data-outside",
      "data-disabled",
      "data-unavailable",
      "data-range-start",
      "data-range-end",
      "data-range-middle",
      "data-preview",
    ],
    keyboard: [
      { key: "Arrow keys", action: "Moves by day or week across grids (RTL-aware)." },
      { key: "Home / End", action: "Jumps to start or end of current week." },
      { key: "PageUp / PageDown", action: "Moves by month (+Shift for year)." },
      { key: "Enter / Space / Escape", action: "Selects focused date / cancels in-progress range." },
    ],
  },
  {
    slug: "date-input",
    name: "Date Input",
    category: "datetime-color",
    pattern: "Segmented spinbuttons",
    summary: "Locale-ordered segmented spinbuttons for ISO dates (YYYY-MM-DD) or date-times with auto-advance typing, paste parsing, and JokiField validation.",
    parts: ["JokiDateInput", "JokiDateInputSegment"],
    helpers: ["createDateInputController"],
    anatomy: `<JokiDateInput v-model="date" name="startDate" min="2026-01-01" max="2027-12-31" />`,
    props: [
      { name: "v-model / defaultValue", part: "JokiDateInput", type: "string | null", description: "ISO date or date-time string." },
      { name: "granularity", part: "JokiDateInput", type: '"day" | "hour" | "minute" | "second"', default: '"day"', description: "Smallest unit segment shown." },
      { name: "hourCycle / locale", part: "JokiDateInput", type: "12 | 24 / string", default: "locale", description: "Clock cycle and BCP 47 locale." },
      { name: "min / max / unavailable", part: "JokiDateInput", type: "string / DateMatchers", description: "Range and disallowed date constraints." },
    ],
    dataAttrs: [
      segmentState,
      attribute("data-type", "Identifies the part of the value shown by a segment.", "year", "month", "day", "hour", "minute", "second", "dayPeriod", "literal"),
      "data-invalid", "data-disabled", "data-readonly",
    ],
    keyboard: [
      { key: "Digits", action: "Fills active segment and auto-advances when complete." },
      { key: "ArrowLeft / ArrowRight", action: "Moves between segments (RTL-aware)." },
      { key: "ArrowUp / ArrowDown / PageUp / PageDown", action: "Steps segment value with wraparound." },
      { key: "Backspace", action: "Clears digit or moves to previous segment." },
    ],
  },
  {
    slug: "date-picker",
    name: "Date Picker",
    category: "datetime-color",
    pattern: "Date picker dialog",
    summary: "Locale-aware date input(s) paired with a top-layer calendar dialog, range selection, presets, clear control, and hidden ISO form submission.",
    parts: [
      "JokiDatePicker",
      "JokiDatePickerInput",
      "JokiDatePickerTrigger",
      "JokiDatePickerContent",
      "JokiDatePickerHint",
      "JokiDatePickerClear",
      "JokiDatePickerPreset",
    ],
    helpers: ["createDatePickerController"],
    anatomy: `<JokiDatePicker v-model="dueDate" name="dueDate">
  <JokiDatePickerInput aria-label="Due date" />
  <JokiDatePickerTrigger>Calendar</JokiDatePickerTrigger>
  <JokiDatePickerClear>Clear</JokiDatePickerClear>
  <JokiDatePickerContent />
</JokiDatePicker>`,
    props: [
      { name: "mode", part: "JokiDatePicker", type: '"single" | "range"', default: '"single"', description: "Single date or inclusive [start, end] range." },
      { name: "v-model / v-model:open", part: "JokiDatePicker", type: "DatePickerValue / boolean", description: "Selected date(s) and dialog open state." },
      { name: "closeOnSelect / dismissible", part: "JokiDatePicker", type: "boolean", default: "true", description: "Controls auto-close on selection and Escape/outside dismissal." },
      { name: "placement", part: "JokiDatePicker", type: "PlacementOptions", default: "{ side: 'bottom', align: 'start', offset: 4 }", description: "Top-layer dialog anchor placement." },
    ],
    dataAttrs: [
      expanded,
      state("Indicates whether the input has a value.", "empty", "filled"),
      state("Marks selected dates and presets.", "selected", "unselected"),
      side, resolvedSide, align, "data-invalid",
    ],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "Alt+ArrowDown", action: "Opens the calendar dialog from the input." },
      { key: "Enter", action: "Commits typed locale date text." },
      { key: "Escape", action: "Cancels range anchor, then closes dialog and restores focus." },
    ],
  },
  {
    slug: "time-input",
    name: "Time Input",
    category: "datetime-color",
    pattern: "Segmented spinbuttons",
    summary: "Locale-ordered segmented time spinbuttons for hour, minute, optional second, and 12h/24h day period submitting ISO HH:mm[:ss].",
    parts: ["JokiTimeInput", "JokiTimeInputSegment"],
    helpers: ["createTimeInputController"],
    anatomy: `<JokiTimeInput v-model="time" granularity="minute" min="09:00" max="17:30" />`,
    props: [
      { name: "v-model / defaultValue", part: "JokiTimeInput", type: "string | null", description: "ISO time string (HH:mm or HH:mm:ss)." },
      { name: "granularity", part: "JokiTimeInput", type: '"hour" | "minute" | "second"', default: '"minute"', description: "Smallest time segment rendered." },
      { name: "hourCycle", part: "JokiTimeInput", type: "12 | 24", default: "locale", description: "12-hour with AM/PM segment or 24-hour clock." },
      { name: "min / max", part: "JokiTimeInput", type: "string", description: "Earliest and latest valid ISO time." },
    ],
    dataAttrs: [
      segmentState,
      attribute("data-type", "Identifies the part of the value shown by a segment.", "hour", "minute", "second", "dayPeriod", "literal"),
      "data-invalid", "data-disabled",
    ],
    keyboard: [
      { key: "Digits / A / P", action: "Fills time segments and toggles AM/PM." },
      { key: "ArrowLeft / ArrowRight", action: "Moves between time segments (RTL-aware)." },
      { key: "ArrowUp / ArrowDown / PageUp / PageDown", action: "Steps by 1 or 3h / 15m / 15s." },
    ],
  },
  {
    slug: "color-picker",
    name: "Color Picker",
    category: "datetime-color",
    pattern: "2D color area & sliders",
    summary: "Gamut-aware color picker (sRGB, Display P3, OKLCH, HSV, HSL) with 2D drag surface, canvas gamut curve, channel sliders, EyeDropper, and swatch listbox.",
    parts: [
      "JokiColorPicker",
      "JokiColorPickerArea",
      "JokiColorPickerAreaCanvas",
      "JokiColorPickerAreaThumb",
      "JokiColorPickerSlider",
      "JokiColorPickerSliderThumb",
      "JokiColorPickerInput",
      "JokiColorPickerChannelInput",
      "JokiColorPickerSwatch",
      "JokiColorPickerEyeDropper",
      "JokiColorPickerSwatches",
      "JokiColorPickerSwatchItem",
    ],
    helpers: ["createColorPickerController", "joki-ui/color: parseColor, formatColor, convertColor, mixColor, contrastRatio, colorDistance, isInGamut, toGamut"],
    anatomy: `<JokiColorPicker v-model="color" space="hsv" format="hex">
  <JokiColorPickerArea><JokiColorPickerAreaThumb /></JokiColorPickerArea>
  <JokiColorPickerSlider channel="hue"><JokiColorPickerSliderThumb /></JokiColorPickerSlider>
  <JokiColorPickerInput aria-label="Hex color" />
  <JokiColorPickerSwatches aria-label="Presets">
    <JokiColorPickerSwatchItem value="#2ee6a6" />
    <JokiColorPickerSwatchItem value="#38e8ff" />
  </JokiColorPickerSwatches>
</JokiColorPicker>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiColorPicker", type: "string", description: "CSS color string value." },
      { name: "space / format", part: "JokiColorPicker", type: '"hsv" | "hsl" | "srgb" | "oklch" / ColorFormat', default: '"hsv" / "hex"', description: "Editing color space and output CSS format." },
      { name: "gamut", part: "JokiColorPicker", type: '"srgb" | "p3" | false', default: '"srgb"', description: "Display gamut clamping enforced on output." },
      { name: "channel", part: "JokiColorPickerSlider", type: "ColorChannel", description: "Channel controlled by the 1D slider or channel input." },
    ],
    dataAttrs: [
      checked,
      attribute("data-channel", "Identifies the channel adjusted by this control.", "hue", "saturation", "brightness", "lightness", "chroma", "red", "green", "blue", "alpha"),
      orientation, "data-unsupported",
    ],
    cssVars: [
      "--joki-color-picker-color",
      "--joki-color-picker-area-background",
      "--joki-color-picker-area-x",
      "--joki-color-picker-area-y",
      "--joki-color-picker-slider-background",
      "--joki-color-picker-slider-thumb-position",
    ],
    keyboard: [
      { key: "Arrow keys (2D area)", action: "Moves X and Y color channels (+Shift for coarse steps)." },
      { key: "Arrow keys (slider / swatches)", action: "Adjusts 1D channel or moves across swatch listbox." },
      { key: "Enter (input)", action: "Commits parsed CSS color string." },
    ],
  },
];
