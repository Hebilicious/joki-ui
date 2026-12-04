/**
 * The libraries that the comparison measures, and the exports of each component family in each one.
 *
 * Each family lists the parts that an app imports to build that widget. The families are matched by what they do,
 * not by name: joki-ui's Command is matched to a combobox, and Headless UI's Select (Listbox) has no search field.
 */
import { fileURLToPath } from "node:url";

export const families = ["popover", "select", "dialog", "menu", "command", "collapsible", "tabs"] as const;
export type Family = (typeof families)[number];

export interface Library {
  /** The name in the table. */
  readonly name: string;
  /** What the entry imports from: a package name, or a file path for joki-ui's built package. */
  readonly source: string;
  /** Whether its components are compiled for Vue's Vapor mode, so an app mounts them with a Vapor app. */
  readonly vapor: boolean;
  readonly exports: Readonly<Record<Family, readonly string[]>>;
}

/** joki-ui as npm ships it: `joki-ui:build` writes it. */
export const jokiDist = fileURLToPath(new URL("../../joki-ui/dist/client/index.js", import.meta.url));

export const libraries: readonly Library[] = [
  {
    name: "joki-ui",
    source: jokiDist,
    vapor: true,
    exports: {
      popover: ["JokiPopover", "JokiPopoverTrigger", "JokiPopoverContent"],
      select: ["JokiSelect", "JokiSelectTrigger", "JokiSelectContent", "JokiSelectList", "JokiSelectOption"],
      dialog: ["JokiDialog", "JokiDialogTrigger", "JokiDialogContent", "JokiDialogTitle", "JokiDialogDescription", "JokiDialogClose"],
      menu: ["JokiMenu", "JokiMenuTrigger", "JokiMenuContent", "JokiMenuItem"],
      command: ["JokiCommand", "JokiCommandInput", "JokiCommandList", "JokiCommandItem", "JokiCommandGroup", "JokiCommandGroupLabel", "JokiCommandEmpty"],
      collapsible: ["JokiCollapsible", "JokiCollapsibleTrigger", "JokiCollapsiblePanel"],
      tabs: ["JokiTabs", "JokiTabsList", "JokiTabsTab", "JokiTabsPanel"],
    },
  },
  {
    name: "Reka UI",
    source: "reka-ui",
    vapor: false,
    exports: {
      popover: ["PopoverRoot", "PopoverTrigger", "PopoverPortal", "PopoverContent"],
      select: ["SelectRoot", "SelectTrigger", "SelectValue", "SelectPortal", "SelectContent", "SelectViewport", "SelectItem", "SelectItemText"],
      dialog: ["DialogRoot", "DialogTrigger", "DialogPortal", "DialogOverlay", "DialogContent", "DialogTitle", "DialogDescription", "DialogClose"],
      menu: ["DropdownMenuRoot", "DropdownMenuTrigger", "DropdownMenuPortal", "DropdownMenuContent", "DropdownMenuItem"],
      command: ["ComboboxRoot", "ComboboxInput", "ComboboxContent", "ComboboxItem", "ComboboxGroup", "ComboboxLabel", "ComboboxEmpty"],
      collapsible: ["CollapsibleRoot", "CollapsibleTrigger", "CollapsibleContent"],
      tabs: ["TabsRoot", "TabsList", "TabsTrigger", "TabsContent"],
    },
  },
  {
    name: "Headless UI",
    source: "@headlessui/vue",
    vapor: false,
    exports: {
      popover: ["Popover", "PopoverButton", "PopoverPanel"],
      select: ["Listbox", "ListboxButton", "ListboxOptions", "ListboxOption"],
      dialog: ["Dialog", "DialogPanel", "DialogTitle", "DialogDescription"],
      menu: ["Menu", "MenuButton", "MenuItems", "MenuItem"],
      command: ["Combobox", "ComboboxInput", "ComboboxOptions", "ComboboxOption"],
      collapsible: ["Disclosure", "DisclosureButton", "DisclosurePanel"],
      tabs: ["TabGroup", "TabList", "Tab", "TabPanels", "TabPanel"],
    },
  },
  {
    name: "ui-sdk",
    source: "@ui-sdk/vue",
    vapor: false,
    exports: {
      popover: ["Popover", "PopoverTrigger", "PopoverContent"],
      select: ["Select", "SelectTrigger", "SelectValue", "SelectContent", "SelectItem"],
      dialog: ["Dialog", "DialogTrigger", "DialogContent", "DialogTitle", "DialogDescription", "DialogClose"],
      menu: ["Menu", "MenuTrigger", "MenuContent", "MenuItem"],
      command: ["Command", "CommandInput", "CommandList", "CommandItem", "CommandGroup", "CommandGroupLabel", "CommandEmpty"],
      collapsible: ["Collapsible", "CollapsibleTrigger", "CollapsiblePanel"],
      tabs: ["Tabs", "TabsList", "TabsTab", "TabsPanel"],
    },
  },
  {
    // Ark UI exports each family as one namespace object (`Popover.Root`, `Popover.Trigger`, …).
    name: "Ark UI",
    source: "@ark-ui/vue",
    vapor: false,
    exports: {
      popover: ["Popover"],
      select: ["Select"],
      dialog: ["Dialog"],
      menu: ["Menu"],
      command: ["Combobox"],
      collapsible: ["Collapsible"],
      tabs: ["Tabs"],
    },
  },
];

/** The sets of families that an app imports, from one widget to all of them. */
export const scenarios: Readonly<Record<string, readonly Family[]>> = {
  Popover: ["popover"],
  "Popover + Select": ["popover", "select"],
  "All 7 families": families,
};
