import { attribute, checked, expanded, status } from "./style-hooks.ts";
import type { ComponentDoc } from "./types.ts";

export const selectionCatalog: readonly ComponentDoc[] = [
  {
    slug: "select",
    name: "Select",
    category: "selection",
    pattern: "Combobox with listbox",
    summary: "Generic controlled dropdown select in the top layer with optional search field, typeahead, and JokiField wiring.",
    parts: ["JokiSelect", "JokiSelectTrigger", "JokiSelectContent", "JokiSelectSearch", "JokiSelectList", "JokiSelectOption"],
    anatomy: `<JokiSelect v-model="selected" :items="items" searchable>
  <JokiSelectTrigger>{{ chosen?.label }}</JokiSelectTrigger>
  <JokiSelectContent>
    <JokiSelectSearch v-model="query" aria-label="Filter" />
    <JokiSelectList aria-label="Options">
      <JokiSelectOption v-for="(opt, i) in options" :key="opt.value" :index="i">
        {{ opt.label }}
      </JokiSelectOption>
    </JokiSelectList>
  </JokiSelectContent>
</JokiSelect>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiSelect", type: 'Item["value"] | null', description: "Controlled or initial selected value." },
      { name: "items", part: "JokiSelect", type: "readonly Item[]", description: "Visible option items ({ value, label, disabled? })." },
      { name: "searchable", part: "JokiSelect", type: "boolean", default: "false", description: "Enables JokiSelectSearch inside the popup." },
      { name: "disabled / readonly / required", part: "JokiSelect", type: "boolean", default: "false", description: "Disables opening, blocks edits while submitting, or requires a selection." },
      { name: "name / form / itemToString", part: "JokiSelect", type: "string / fn", description: "Native form submission, form association, and value serializer." },
      { name: "placement", part: "JokiSelect", type: "PlacementOptions", default: "{}", description: "Top-layer anchor placement." },
      { name: "@open-change", part: "JokiSelect", type: "(open: boolean) => void", description: "Emits when popup opens or closes." },
    ],
    dataAttrs: [expanded, checked, "data-highlighted", "data-disabled", "data-readonly", "data-required"],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "ArrowDown / ArrowUp", action: "Opens popup or moves option highlight." },
      { key: "Enter / Space", action: "Selects highlighted option and closes." },
      { key: "Escape", action: "Closes popup and restores focus to trigger." },
    ],
  },
  {
    slug: "combobox",
    name: "Combobox",
    category: "selection",
    pattern: "Editable combobox",
    summary: "Filterable value-selection combobox with async loader composable (useAsyncOptions), pagination, live status, and form submission.",
    parts: [
      "JokiCombobox",
      "JokiComboboxInput",
      "JokiComboboxTrigger",
      "JokiComboboxClear",
      "JokiComboboxContent",
      "JokiComboboxList",
      "JokiComboboxOption",
      "JokiComboboxGroup",
      "JokiComboboxGroupLabel",
      "JokiComboboxEmpty",
      "JokiComboboxStatus",
    ],
    helpers: ["useAsyncOptions"],
    anatomy: `<JokiCombobox v-model="value" :items="filtered" @query-change="onQuery">
  <JokiComboboxInput aria-label="Framework" />
  <JokiComboboxTrigger aria-label="Toggle" />
  <JokiComboboxClear aria-label="Clear" />
  <JokiComboboxContent>
    <JokiComboboxStatus />
    <JokiComboboxList aria-label="Frameworks">
      <JokiComboboxOption v-for="(opt, i) in filtered" :key="opt.value" :index="i">
        {{ opt.label }}
      </JokiComboboxOption>
    </JokiComboboxList>
    <JokiComboboxEmpty>No matches</JokiComboboxEmpty>
  </JokiComboboxContent>
</JokiCombobox>`,
    props: [
      { name: "v-model", part: "JokiCombobox", type: 'Item["value"] | null', default: "null", description: "Selected item value or null." },
      { name: "options", part: "JokiCombobox", type: "readonly Item[]", description: "Options supplied for the current query." },
      { name: "status", part: "JokiCombobox", type: '"idle" | "loading" | "error"', default: '"idle"', description: "Sets aria-busy and surfaces in Status/Empty." },
      { name: "itemToLabel", part: "JokiCombobox", type: '(value: Item["value"]) => string', description: "Resolves label when chosen value is not in current options." },
      { name: "autoHighlight", part: "JokiCombobox", type: "boolean", default: "false", description: "Highlights the first match while typing." },
      { name: "@query-change", part: "JokiCombobox", type: "(query: string, details: ComboboxQueryChangeDetails) => void", description: "Reports a change to the search text." },
      { name: "@load-more", part: "JokiCombobox", type: "() => void", description: "Requests more results when the highlight reaches the end." },
    ],
    dataAttrs: [expanded, "data-highlighted", status, "data-disabled"],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "ArrowDown / ArrowUp", action: "Moves aria-activedescendant while keeping focus in input." },
      { key: "Enter", action: "Selects highlighted option." },
      { key: "Escape", action: "Closes popup and reverts uncommitted input text." },
    ],
  },
  {
    slug: "autocomplete",
    name: "Autocomplete",
    category: "selection",
    pattern: "Editable combobox",
    summary: "Free-text input with top-layer popup suggestions, optional inline completion (aria-autocomplete='both'), and direct text submission.",
    parts: [
      "JokiAutocomplete",
      "JokiAutocompleteInput",
      "JokiAutocompleteTrigger",
      "JokiAutocompleteClear",
      "JokiAutocompleteContent",
      "JokiAutocompleteList",
      "JokiAutocompleteItem",
      "JokiAutocompleteGroup",
      "JokiAutocompleteGroupLabel",
      "JokiAutocompleteEmpty",
      "JokiAutocompleteStatus",
    ],
    anatomy: `<JokiAutocomplete v-model="text" :items="items" inline-complete v-slot="{ items: visible }">
  <JokiAutocompleteInput aria-label="Search" />
  <JokiAutocompleteClear>Clear</JokiAutocompleteClear>
  <JokiAutocompleteContent>
    <JokiAutocompleteList aria-label="Suggestions">
      <JokiAutocompleteItem v-for="(item, i) in visible" :key="item.value" :index="i">
        {{ item.label }}
      </JokiAutocompleteItem>
    </JokiAutocompleteList>
    <JokiAutocompleteEmpty>No suggestions</JokiAutocompleteEmpty>
  </JokiAutocompleteContent>
</JokiAutocomplete>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiAutocomplete", type: "string", default: '""', description: "Typed text value (arbitrary text is preserved)." },
      { name: "items / emptyItems", part: "JokiAutocomplete", type: "readonly Item[]", description: "Suggestions list and optional empty-query recents." },
      { name: "filter", part: "JokiAutocomplete", type: '"contains" | "startsWith" | fn | false', default: '"contains"', description: "Built-in or custom filter strategy." },
      { name: "inlineComplete", part: "JokiAutocomplete", type: "boolean", default: "false", description: "Completes first prefix match after caret and previews on arrows." },
      { name: "openOnFocus / submitOnSelect", part: "JokiAutocomplete", type: "boolean", default: "false", description: "Opens suggestions on focus and optionally submits on pick." },
    ],
    dataAttrs: [expanded, "data-highlighted", status],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "ArrowDown / ArrowUp", action: "Moves highlight and previews inline completion." },
      { key: "ArrowRight / End", action: "Accepts inline completion suffix." },
      { key: "Enter", action: "Applies highlighted suggestion or submits typed text." },
      { key: "Escape", action: "Reverts unaccepted completion and closes popup." },
    ],
  },
  {
    slug: "command",
    name: "Command",
    category: "selection",
    pattern: "Combobox with listbox",
    summary: "Always-visible filterable command list and nested page stack for command palettes and instant site search.",
    parts: [
      "JokiCommand",
      "JokiCommandInput",
      "JokiCommandList",
      "JokiCommandItem",
      "JokiCommandGroup",
      "JokiCommandGroupLabel",
      "JokiCommandPage",
      "JokiCommandEmpty",
      "JokiCommandStatus",
    ],
    anatomy: `<JokiCommand v-model:pages="pages" :items="items" @select="onSelect">
  <JokiCommandInput v-model="query" aria-label="Commands" />
  <JokiCommandStatus class="sr-only" />
  <JokiCommandList aria-label="Commands">
    <JokiCommandItem v-for="(item, i) in items" :key="item.label" :index="i">
      {{ item.label }}
    </JokiCommandItem>
  </JokiCommandList>
  <JokiCommandEmpty>No commands found</JokiCommandEmpty>
</JokiCommand>`,
    props: [
      { name: "items", part: "JokiCommand", type: "readonly Item[]", description: "Filtered command items ({ label, disabled?, page? })." },
      { name: "v-model:pages", part: "JokiCommand", type: "readonly string[]", description: "Controlled stack of nested command pages." },
      { name: "loop", part: "JokiCommand", type: "boolean", default: "true", description: "Wraps arrow navigation at list boundaries." },
      { name: "@select", part: "JokiCommand", type: "(item: Item) => void", description: "Fires when a leaf command is activated." },
    ],
    dataAttrs: ["data-highlighted", "data-disabled"],
    keyboard: [
      { key: "ArrowDown / ArrowUp / Home / End", action: "Moves active option while focus remains in input." },
      { key: "Enter", action: "Selects leaf command or pushes nested page." },
      { key: "Backspace (empty)", action: "Pops current nested page and restores prior query." },
      { key: "Escape", action: "Clears query, then pops page, then bubbles to enclosing dialog." },
    ],
  },
  {
    slug: "listbox",
    name: "Listbox",
    category: "selection",
    pattern: "Listbox",
    summary: "Standalone always-visible single or multi-select listbox with Shift ranges, Ctrl/Cmd+A, typeahead, groups, and hidden form inputs.",
    parts: ["JokiListbox", "JokiListboxOption", "JokiListboxOptionIndicator", "JokiListboxGroup", "JokiListboxGroupLabel"],
    anatomy: `<JokiListbox v-model="selected" multiple aria-label="Toppings">
  <JokiListboxGroup>
    <JokiListboxGroupLabel>Herbs</JokiListboxGroupLabel>
    <JokiListboxOption value="basil">
      <JokiListboxOptionIndicator>✓</JokiListboxOptionIndicator>
      Basil
    </JokiListboxOption>
  </JokiListboxGroup>
</JokiListbox>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiListbox", type: "string | string[] | null", description: "Selected value or array in multiple mode." },
      { name: "multiple", part: "JokiListbox", type: "boolean", default: "false", description: "Enables multi-select, Shift ranges, and Ctrl/Cmd+A." },
      { name: "activation", part: "JokiListbox", type: '"automatic" | "manual"', default: "auto / manual", description: "Selection follows focus or waits for Space/Enter." },
      { name: "deselectable", part: "JokiListbox", type: "boolean", default: "false", description: "Allows clearing single selection by pressing it again." },
      { name: "orientation / loop", part: "JokiListbox", type: '"vertical" | "horizontal" / boolean', default: '"vertical" / true', description: "Arrow axis and wrap behavior." },
    ],
    dataAttrs: [checked, "data-highlighted", "data-disabled"],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves roving focus across options and groups." },
      { key: "Shift+Arrow", action: "Extends selection range in multiple mode." },
      { key: "Ctrl/Cmd+A", action: "Selects all enabled options in multiple mode." },
      { key: "Space / Enter", action: "Toggles or selects focused option." },
    ],
  },
  {
    slug: "trigger-menu",
    name: "Trigger Menu",
    category: "selection",
    pattern: "Trigger menu",
    summary: "Caret-anchored suggestion listbox opened by typing trigger characters (@, #, /) inside a textarea, input, or JokiTokenInput.",
    parts: [
      "JokiTriggerMenu",
      "JokiTriggerMenuInput",
      "JokiTriggerMenuContent",
      "JokiTriggerMenuList",
      "JokiTriggerMenuItem",
      "JokiTriggerMenuEmpty",
      "JokiTriggerMenuStatus",
    ],
    anatomy: `<JokiTriggerMenu :triggers="[{ char: '@', items: people }]">
  <template #default="{ items }">
    <JokiTriggerMenuInput v-model="text" aria-label="Message" />
    <JokiTriggerMenuContent>
      <JokiTriggerMenuItem v-for="(item, i) in items" :key="item.value" :index="i">
        {{ item.label }}
      </JokiTriggerMenuItem>
      <JokiTriggerMenuEmpty>No matches</JokiTriggerMenuEmpty>
    </JokiTriggerMenuContent>
  </template>
</JokiTriggerMenu>`,
    props: [
      { name: "triggers", part: "JokiTriggerMenu", type: "readonly TriggerDefinition<Item>[]", description: "Trigger rules (char, boundary, static or abortable async items, insert)." },
      { name: "v-model:open", part: "JokiTriggerMenu", type: "boolean", description: "Controlled open state." },
      { name: "placement", part: "JokiTriggerMenu", type: "PlacementOptions", default: "{ side: 'bottom', align: 'start', offset: 4 }", description: "Placement relative to the trigger character caret rect." },
      { name: "@select", part: "JokiTriggerMenu", type: "(item, details) => void", description: "Intercept or customize text/token insertion." },
    ],
    dataAttrs: [expanded, "data-highlighted", "data-disabled"],
    cssVars: ["--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "Trigger char (@, #, /)", action: "Opens suggestion popup anchored at the caret." },
      { key: "ArrowDown / ArrowUp", action: "Navigates suggestions while focus stays in editor." },
      { key: "Enter / Tab", action: "Inserts the highlighted suggestion with native undo support." },
      { key: "Escape / Ctrl+Space", action: "Dismisses current match / reopens at caret." },
    ],
  },
  {
    slug: "tree",
    name: "Tree",
    category: "selection",
    pattern: "Tree view",
    summary: "Hierarchical WAI-ARIA tree view with roving tabindex, expand/collapse branches, typeahead, single or multi-select, and '*' sibling expansion.",
    parts: ["JokiTree"],
    anatomy: `<JokiTree v-model="selected" v-model:expanded="expanded" :items="nodes" aria-label="Files">
  <template #default="{ item, level, selected, expanded }">
    <span>{{ item.label }}</span>
  </template>
</JokiTree>`,
    props: [
      { name: "items", part: "JokiTree", type: "readonly TreeItemData[]", description: "Nested tree data ({ value, label, disabled?, children? })." },
      { name: "v-model", part: "JokiTree", type: "string | string[] | null", default: "null", description: "Selected node value(s)." },
      { name: "v-model:expanded", part: "JokiTree", type: "string[]", default: "[]", description: "Expanded branch node values." },
      { name: "multiple", part: "JokiTree", type: "boolean", default: "false", description: "Enables aria-multiselectable and Ctrl/Cmd+A." },
      { name: "current", part: "JokiTree", type: "string | null", description: "Marks the matching item with aria-current and data-current." },
      { name: "as", part: "JokiTree", type: "string", default: '"div"', description: "Rendered root element tag." },
    ],
    dataAttrs: [
      checked,
      "data-disabled",
      "data-current",
      attribute("aria-expanded", "Indicates whether a branch shows its children.", "true", "false"),
      attribute("aria-selected", "Marks selected tree items.", "true", "false"),
      attribute("aria-disabled", "Marks a disabled tree item.", "true"),
    ],
    keyboard: [
      { key: "ArrowDown / ArrowUp", action: "Moves between visible tree items." },
      { key: "ArrowRight / ArrowLeft", action: "Expands/moves into child or collapses/moves to parent (RTL-aware)." },
      { key: "*", action: "Expands all sibling branches at the current level." },
      { key: "Enter / Space", action: "Activates or selects the focused node." },
    ],
  },
];
