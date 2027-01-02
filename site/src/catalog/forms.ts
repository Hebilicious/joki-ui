import { attribute, checked, orientation, state } from "./style-hooks.ts";
import type { ComponentDoc } from "./types.ts";

export const formsCatalog: readonly ComponentDoc[] = [
  {
    slug: "field",
    name: "Field",
    category: "forms",
    pattern: "Form field and fieldset",
    summary: "Connects labels, descriptions, native constraint validation errors, and fieldsets to native or custom joki-ui form controls.",
    parts: ["JokiField", "JokiFieldLabel", "JokiFieldControl", "JokiFieldDescription", "JokiFieldError", "JokiFieldSet", "JokiFieldLegend"],
    helpers: ["useFieldControl"],
    anatomy: `<JokiFieldSet>
  <JokiFieldLegend>Account</JokiFieldLegend>
  <JokiField name="email">
    <JokiFieldLabel>Email</JokiFieldLabel>
    <JokiFieldControl type="email" required />
    <JokiFieldDescription>Used for login alerts.</JokiFieldDescription>
    <JokiFieldError match="valueMissing">Email is required.</JokiFieldError>
  </JokiField>
</JokiFieldSet>`,
    props: [
      { name: "name", part: "JokiField", type: "string", description: "Shared form field name inherited by controls." },
      { name: "disabled", part: "JokiField", type: "boolean", default: "false", description: "Disables control; also inherits JokiFieldSet / <fieldset disabled>." },
      { name: "invalid", part: "JokiField", type: "boolean | undefined", description: "Overrides native Constraint Validation error visibility." },
      { name: "match", part: "JokiFieldError", type: "boolean | ValidityKey", description: "Matches a specific ValidityState flag or shows for any invalid state." },
    ],
    dataAttrs: ["data-disabled", "data-required", "data-focused", "data-invalid", "data-valid"],
    keyboard: [{ key: "Submit", action: "Prevents native tooltip when JokiFieldError is present and focuses the first invalid control." }],
  },
  {
    slug: "label",
    name: "Label",
    category: "forms",
    pattern: "Form label",
    summary: "Native <label> that associates and activates both built-in inputs and custom non-native controls like RadioGroup, Switch, and Slider.",
    parts: ["JokiLabel"],
    anatomy: `<JokiLabel for="plan">Plan</JokiLabel>
<JokiRadioGroup id="plan" default-value="pro">…</JokiRadioGroup>`,
    props: [
      { name: "for", part: "JokiLabel", type: "string", description: "ID of the native or custom control to name and activate." },
      { name: "as", part: "JokiLabel", type: "string", default: '"label"', description: "Rendered element; non-label tags still wire aria-labelledby and click activation." },
    ],
    dataAttrs: [],
    keyboard: [{ key: "Click", action: "Focuses or activates the associated native or custom control." }],
  },
  {
    slug: "input",
    name: "Input",
    category: "forms",
    pattern: "Text input and group",
    summary: "JokiField-wired native <input> with adornment group focus forwarding, pre-hydration value adoption, and an accessible clear button.",
    parts: ["JokiInput", "JokiInputGroup", "JokiInputClear"],
    anatomy: `<JokiInputGroup>
  <span>https://</span>
  <JokiInput v-model="url" placeholder="joki-ui.dev" />
  <JokiInputClear aria-label="Clear">×</JokiInputClear>
</JokiInputGroup>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiInput", type: "string", description: "Controlled or uncontrolled string value (supports .trim)." },
      { name: "disabled / readonly / required", part: "JokiInput", type: "boolean", default: "false", description: "Native form states synced with JokiField." },
      { name: "@value-change", part: "JokiInput", type: "(value, details) => void", description: "Cancelable change event with reason ('input-change', 'clear-press', 'reset', 'imperative')." },
    ],
    dataAttrs: ["data-filled", "data-disabled", "data-readonly", "data-required", "data-focused", "data-invalid", "data-valid"],
    keyboard: [{ key: "Escape", action: "Clears filled text when JokiInputClear is composed inside JokiInputGroup." }],
  },
  {
    slug: "textarea",
    name: "Textarea",
    category: "forms",
    pattern: "Form textarea",
    summary: "Auto-resizing <textarea> using CSS field-sizing: content with ResizeObserver fallback, IME-safe submit shortcuts, and JokiField wiring.",
    parts: ["JokiTextarea"],
    anatomy: `<JokiTextarea v-model="notes" auto-resize submit-on="mod+enter" placeholder="Write a note…" />`,
    props: [
      { name: "v-model / defaultValue", part: "JokiTextarea", type: "string", description: "Controlled or uncontrolled text value." },
      { name: "autoResize", part: "JokiTextarea", type: "boolean", default: "false", description: "Grows and shrinks with content up to CSS max-height." },
      { name: "submitOn", part: "JokiTextarea", type: '"none" | "enter" | "mod+enter"', default: '"none"', description: "Keyboard submit shortcut (ignores IME composition)." },
      { name: "@submit", part: "JokiTextarea", type: "(value, details) => void", description: "Runs on submit shortcut instead of form.requestSubmit()." },
    ],
    dataAttrs: ["data-filled", "data-disabled", "data-readonly", "data-required", "data-focused", "data-invalid", "data-valid"],
    keyboard: [
      { key: "Enter / Cmd+Enter", action: "Triggers @submit or form submission when submitOn is set." },
      { key: "Shift+Enter", action: "Always inserts a newline." },
    ],
  },
  {
    slug: "password-input",
    name: "Password Input",
    category: "forms",
    pattern: "Password input",
    summary: "Password field with caret-preserving visibility toggle, Caps Lock detection, auto-hide on submit/pagehide, and JokiField integration.",
    parts: ["JokiPasswordInput", "JokiPasswordInputControl", "JokiPasswordInputToggle"],
    anatomy: `<JokiPasswordInput v-slot="{ visible, capsLock }" v-model="password">
  <JokiPasswordInputControl />
  <JokiPasswordInputToggle>{{ visible ? "Hide" : "Show" }}</JokiPasswordInputToggle>
</JokiPasswordInput>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiPasswordInput", type: "string", description: "Password text value." },
      { name: "v-model:visible / defaultVisible", part: "JokiPasswordInput", type: "boolean", default: "false", description: "Controls visibility (resets to hidden on submit, reset, and pagehide)." },
      { name: "autoComplete", part: "JokiPasswordInput", type: '"current-password" | "new-password" | "off"', default: '"current-password"', description: "Password manager hint." },
    ],
    dataAttrs: [
      state("Indicates whether the password is readable.", "visible", "hidden"),
      "data-caps-lock", "data-filled", "data-disabled", "data-readonly",
    ],
    keyboard: [{ key: "Space / Enter (on toggle)", action: "Toggles password visibility without losing keyboard context." }],
  },
  {
    slug: "number-input",
    name: "Number Input",
    category: "forms",
    pattern: "Spinbutton",
    summary: "Locale-formatted numeric spinbutton with press-and-hold steppers, modifier-key step sizes, optional wheel stepping, and raw hidden form submission.",
    parts: ["JokiNumberInput", "JokiNumberInputControl", "JokiNumberInputIncrement", "JokiNumberInputDecrement"],
    anatomy: `<JokiNumberInput v-model="amount" :min="0" :max="100" :step="5">
  <JokiNumberInputDecrement>−</JokiNumberInputDecrement>
  <JokiNumberInputControl aria-label="Amount" />
  <JokiNumberInputIncrement>+</JokiNumberInputIncrement>
</JokiNumberInput>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiNumberInput", type: "number | null", default: "null", description: "Numeric value or null when empty." },
      { name: "min / max / step", part: "JokiNumberInput", type: "number", default: "±∞ / 1", description: "Bounds and base increment." },
      { name: "largeStep / smallStep", part: "JokiNumberInput", type: "number", default: "step*10 / step/10", description: "Shift/PageUp and Alt fine steps." },
      { name: "format / locale", part: "JokiNumberInput", type: "Intl.NumberFormatOptions / string", description: "Currency, percent, or unit display and parsing." },
      { name: "wheel", part: "JokiNumberInput", type: "boolean", default: "false", description: "Enables mouse-wheel stepping while focused." },
    ],
    dataAttrs: ["data-disabled", "data-readonly", "data-required", "data-at-bound"],
    keyboard: [
      { key: "ArrowUp / ArrowDown", action: "Steps by step (+Shift for largeStep, +Alt for smallStep)." },
      { key: "PageUp / PageDown", action: "Steps by largeStep." },
      { key: "Home / End", action: "Jumps to min or max when finite." },
    ],
  },
  {
    slug: "otp-input",
    name: "OTP Input",
    category: "forms",
    pattern: "One-time code input",
    summary: "Single native input overlaid across visual slots for one tab stop, native SMS autocomplete='one-time-code', paste, and browser undo/redo.",
    parts: ["JokiOtpInput", "JokiOtpInputGroup", "JokiOtpInputSlot", "JokiOtpInputSeparator"],
    helpers: ["createOtpInputController"],
    anatomy: `<JokiOtpInput v-model="code" :length="6" @complete="onComplete">
  <JokiOtpInputGroup>
    <JokiOtpInputSlot :index="0" />
    <JokiOtpInputSlot :index="1" />
    <JokiOtpInputSlot :index="2" />
  </JokiOtpInputGroup>
  <JokiOtpInputSeparator>-</JokiOtpInputSeparator>
  <JokiOtpInputGroup>
    <JokiOtpInputSlot :index="3" />
    <JokiOtpInputSlot :index="4" />
    <JokiOtpInputSlot :index="5" />
  </JokiOtpInputGroup>
</JokiOtpInput>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiOtpInput", type: "string", default: '""', description: "Code string value." },
      { name: "length", part: "JokiOtpInput", type: "number", default: "6", description: "Number of slots." },
      { name: "pattern", part: "JokiOtpInput", type: '"digits" | "letters" | "alphanumeric" | RegExp', default: '"digits"', description: "Allowed character filter." },
      { name: "mask", part: "JokiOtpInput", type: "boolean | string", default: "false", description: "Visually masks filled slots." },
      { name: "@complete", part: "JokiOtpInput", type: "(value, details) => void", description: "Fires when every slot is filled." },
    ],
    dataAttrs: [
      state("Tracks how much of the code is entered.", "empty", "partial", "complete"),
      state("Marks the active slot.", "active", "idle"),
      "data-filled", "data-fake-caret", "data-masked",
    ],
    cssVars: ["--joki-otp-input-length", "--joki-otp-input-index", "--joki-otp-input-badge-space"],
    keyboard: [
      { key: "0–9 / Paste", action: "Fills slots sequentially and fires @complete." },
      { key: "ArrowLeft / ArrowRight / Backspace", action: "Native caret navigation and deletion across slots." },
    ],
  },
  {
    slug: "file-input",
    name: "File Input",
    category: "forms",
    pattern: "File input & roving list",
    summary: "File picker, drag-and-drop dropzone, clipboard paste, size/type validation with rejections, and roving-focus removable file list.",
    parts: ["JokiFileInput", "JokiFileInputTrigger", "JokiFileInputDropzone", "JokiFileInputList", "JokiFileInputItem", "JokiFileInputItemRemove"],
    helpers: ["fileRelativePath"],
    anatomy: `<JokiFileInput v-model="files" accept="image/*,.pdf" multiple :max-files="3">
  <JokiFileInputDropzone>
    <JokiFileInputTrigger>Browse files</JokiFileInputTrigger>
  </JokiFileInputDropzone>
  <JokiFileInputList aria-label="Selected files">
    <JokiFileInputItem v-for="file in files" :key="file.name" :file="file">
      <span>{{ file.name }}</span>
      <JokiFileInputItemRemove>×</JokiFileInputItemRemove>
    </JokiFileInputItem>
  </JokiFileInputList>
</JokiFileInput>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiFileInput", type: "readonly File[]", default: "[]", description: "Accepted files list." },
      { name: "accept / multiple / maxFiles", part: "JokiFileInput", type: "string | string[] / boolean / number", description: "File type filter and batch limits." },
      { name: "minSize / maxSize / validate", part: "JokiFileInput", type: "number / FileValidator", description: "Byte limits and custom per-file validator." },
      { name: "@reject", part: "JokiFileInput", type: "(rejected, details) => void", description: "Reports rejected files with structured reasons." },
    ],
    dataAttrs: ["data-dragging", "data-drag-accept", "data-drag-reject", "data-disabled"],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves roving focus across attached file items." },
      { key: "Backspace / Delete", action: "Removes the focused file item and transfers focus." },
    ],
  },
  {
    slug: "token-input",
    name: "Token Input",
    category: "forms",
    pattern: "Multiline textbox with tokens",
    summary: "Contenteditable multiline editor with atomic inline tokens, codec serialization, undo/redo history, clipboard round-trip, and JokiTriggerMenu integration.",
    parts: ["JokiTokenInput", "JokiTokenInputEditor", "JokiTokenInputToken", "JokiTokenInputTokenRemove"],
    helpers: ["createTokenInputController", "joki-ui/token: defaultCodec, toText, fromText, toLabel"],
    anatomy: `<JokiTokenInput v-model="value" @submit="onSubmit">
  <JokiTokenInputEditor aria-label="Prompt" placeholder="Type @ to mention…" />
  <template #token="{ token }">
    <JokiTokenInputToken>
      {{ token.label }}
      <JokiTokenInputTokenRemove>×</JokiTokenInputTokenRemove>
    </JokiTokenInputToken>
  </template>
</JokiTokenInput>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiTokenInput", type: "TokenInputValue", default: "[]", description: "Array of strings and atomic Token objects." },
      { name: "tokenDeletion", part: "JokiTokenInput", type: '"whole" | "select" | "revert"', default: '"whole"', description: "Backspace behavior on adjacent tokens." },
      { name: "submitOn", part: "JokiTokenInput", type: '"enter" | "mod+enter" | "none"', default: '"enter"', description: "Shortcut that emits @submit (Shift+Enter inserts newline)." },
      { name: "codec / copy", part: "JokiTokenInput", type: 'TokenCodec / "codec" | "label"', default: 'defaultCodec / "codec"', description: "Text serialization format for forms and clipboard." },
    ],
    dataAttrs: [
      state("Indicates whether the editor has content.", "empty", "filled"),
      state("Marks selected tokens.", "selected", "unselected"),
      attribute("data-token-type", "Style tokens by their application-defined type.", "string"),
      "data-pending", "data-unresolved",
    ],
    keyboard: [
      { key: "Backspace / Delete", action: "Removes, arms, or reverts adjacent atomic tokens." },
      { key: "Ctrl/Cmd+Z / Shift+Z", action: "Steps through built-in undo/redo history." },
      { key: "Enter / Shift+Enter", action: "Submits or inserts newline." },
    ],
  },
  {
    slug: "checkbox",
    name: "Checkbox",
    category: "forms",
    pattern: "Checkbox",
    summary: "Tri-state checkbox and checkbox group with parent select-all coordination, SSR hidden native inputs, and JokiField wiring.",
    parts: ["JokiCheckbox", "JokiCheckboxIndicator", "JokiCheckboxGroup"],
    anatomy: `<JokiCheckboxGroup v-model="selected" :all-values="['a', 'b']">
  <JokiCheckbox parent><JokiCheckboxIndicator>✓</JokiCheckboxIndicator></JokiCheckbox>
  <JokiCheckbox value="a"><JokiCheckboxIndicator>✓</JokiCheckboxIndicator></JokiCheckbox>
  <JokiCheckbox value="b"><JokiCheckboxIndicator>✓</JokiCheckboxIndicator></JokiCheckbox>
</JokiCheckboxGroup>`,
    props: [
      { name: "v-model / defaultChecked", part: "JokiCheckbox", type: 'boolean | "indeterminate"', description: "Checked state for standalone checkbox." },
      { name: "parent", part: "JokiCheckbox", type: "boolean", default: "false", description: "Reflects and toggles all enabled children in a JokiCheckboxGroup." },
      { name: "v-model / allValues", part: "JokiCheckboxGroup", type: "readonly string[]", description: "Selected child values and full list for SSR indeterminate parent state." },
      { name: "keepMounted", part: "JokiCheckboxIndicator", type: "boolean", default: "false", description: "Keeps indicator in DOM while unchecked." },
    ],
    dataAttrs: [
      state("Show whether all, some or none of the choices apply.", "checked", "unchecked", "indeterminate"),
      "data-disabled", "data-readonly", "data-required",
    ],
    keyboard: [
      { key: "Space", action: "Toggles the focused checkbox." },
      { key: "Enter", action: "Submits the enclosing form (never toggles)." },
    ],
  },
  {
    slug: "radio",
    name: "Radio Group",
    category: "forms",
    pattern: "Radio group",
    summary: "Mutually exclusive radio options with RTL-aware roving focus on both arrow axes and hidden native radio inputs for forms.",
    parts: ["JokiRadioGroup", "JokiRadio", "JokiRadioIndicator"],
    anatomy: `<JokiRadioGroup v-model="plan" aria-label="Plan">
  <JokiRadio value="starter"><JokiRadioIndicator /> Starter</JokiRadio>
  <JokiRadio value="pro"><JokiRadioIndicator /> Pro</JokiRadio>
</JokiRadioGroup>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiRadioGroup", type: "string | null", description: "Selected radio value." },
      { name: "disabled / readonly / required", part: "JokiRadioGroup", type: "boolean", default: "false", description: "Form control states." },
      { name: "loop", part: "JokiRadioGroup", type: "boolean", default: "true", description: "Wraps roving arrow navigation." },
      { name: "name / form", part: "JokiRadioGroup", type: "string", description: "Hidden native radio input attributes." },
    ],
    dataAttrs: [checked, "data-disabled", "data-readonly", "data-required"],
    keyboard: [
      { key: "Arrow keys", action: "Moves focus and selects next/previous enabled radio (RTL-aware)." },
      { key: "Space", action: "Selects the focused radio." },
    ],
  },
  {
    slug: "switch",
    name: "Switch",
    category: "forms",
    pattern: "Switch",
    summary: "Binary on/off WAI-ARIA switch with a hidden native checkbox for SSR form submission, validation, and reset.",
    parts: ["JokiSwitch", "JokiSwitchThumb"],
    anatomy: `<JokiSwitch v-model="enabled" aria-label="Enable notifications">
  <JokiSwitchThumb />
</JokiSwitch>`,
    props: [
      { name: "v-model / defaultChecked", part: "JokiSwitch", type: "boolean", default: "false", description: "Checked state." },
      { name: "disabled / readonly / required", part: "JokiSwitch", type: "boolean", default: "false", description: "Native form states." },
      { name: "name / value / form", part: "JokiSwitch", type: "string", default: 'value="on"', description: "Form submission attributes." },
    ],
    dataAttrs: [checked, "data-disabled", "data-readonly", "data-required"],
    keyboard: [
      { key: "Space", action: "Toggles the switch." },
      { key: "Enter", action: "Submits the owning form." },
    ],
  },
  {
    slug: "slider",
    name: "Slider",
    category: "forms",
    pattern: "Slider / multi-thumb slider",
    summary: "Single or multi-thumb range slider with off-center pointer drag, vertical and RTL modes, locale formatting, and JokiField wiring.",
    parts: ["JokiSlider", "JokiSliderControl", "JokiSliderTrack", "JokiSliderRange", "JokiSliderThumb", "JokiSliderValue"],
    anatomy: `<JokiSlider v-model="range" :min="0" :max="100" :min-steps-between-thumbs="5">
  <JokiSliderControl>
    <JokiSliderTrack>
      <JokiSliderRange />
      <JokiSliderThumb :index="0" aria-label="Minimum" />
      <JokiSliderThumb :index="1" aria-label="Maximum" />
    </JokiSliderTrack>
  </JokiSliderControl>
  <JokiSliderValue />
</JokiSlider>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiSlider", type: "number | number[]", default: "min", description: "Single number or multi-thumb array." },
      { name: "min / max / step / largeStep", part: "JokiSlider", type: "number", default: "0 / 100 / 1 / step * 10", description: "Bounds and keyboard steps." },
      { name: "minStepsBetweenThumbs", part: "JokiSlider", type: "number", default: "0", description: "Prevents neighbouring thumbs from crossing." },
      { name: "orientation", part: "JokiSlider", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Track orientation." },
      { name: "@value-change", part: "JokiSlider", type: "(value: Value, details: SliderValueChangeDetails) => void", description: "Reports changes as the thumb moves." },
      { name: "@value-commit", part: "JokiSlider", type: "(value: Value, details: SliderValueCommitDetails) => void", description: "Reports the final value when the interaction ends." },
    ],
    dataAttrs: [orientation, "data-disabled", "data-readonly", "data-required", "data-dragging"],
    cssVars: ["--joki-slider-range-start", "--joki-slider-range-size", "--joki-slider-thumb-position"],
    keyboard: [
      { key: "Arrow keys", action: "Steps thumb by step (RTL-aware)." },
      { key: "Shift+Arrow / PageUp / PageDown", action: "Steps thumb by largeStep." },
      { key: "Home / End", action: "Moves thumb to min or max bound." },
    ],
  },
  {
    slug: "rating",
    name: "Rating",
    category: "forms",
    pattern: "Radio group / img",
    summary: "Whole or half-star rating on a WAI-ARIA radiogroup with hover preview, RTL arrows, deselectable clearing, and read-only img display.",
    parts: ["JokiRating", "JokiRatingItem"],
    anatomy: `<JokiRating v-model="score" :max="5" :step="0.5" deselectable v-slot="{ items }">
  <JokiRatingItem v-for="i in items" :key="i" :index="i" v-slot="{ state }">
    <span :data-fill="state">★</span>
  </JokiRatingItem>
</JokiRating>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiRating", type: "number | null", description: "Selected score." },
      { name: "max / step", part: "JokiRating", type: "number", default: "5 / 1", description: "Total stars and fractional increment (0.5 for half stars)." },
      { name: "deselectable", part: "JokiRating", type: "boolean", default: "false", description: "Pressing the active star clears score to null." },
      { name: "readonly", part: "JokiRating", type: "boolean", default: "false", description: "Renders role='img' for arbitrary fractional display." },
    ],
    dataAttrs: [
      state("Distinguish a pointer preview from the committed rating.", "idle", "previewing"),
      state("Fill each rating item according to its score.", "empty", "partial", "filled"),
      "data-highlighted", "data-disabled", "data-readonly",
    ],
    cssVars: ["--joki-rating-fill"],
    keyboard: [
      { key: "Arrow keys", action: "Moves and selects next/previous star step (RTL-aware)." },
      { key: "Home / End", action: "Jumps to minimum or maximum star." },
      { key: "Space", action: "Selects or clears when deselectable." },
    ],
  },
];
