export interface PaletteCommand {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly page?: string;
  readonly disabled?: boolean;
}

export const ROOT_COMMANDS: readonly PaletteCommand[] = [
  { id: "calendar", label: "Calendar", group: "Suggestions" },
  { id: "emoji", label: "Search Emoji", group: "Suggestions" },
  { id: "calculator", label: "Calculator", group: "Suggestions", disabled: true },
  { id: "profile", label: "Profile", group: "Settings" },
  { id: "billing", label: "Billing", group: "Settings" },
  { id: "theme", label: "Change theme…", group: "Settings", page: "theme" },
  { id: "status", label: "Status…", group: "Settings", page: "status" },
  { id: "locked", label: "Locked page…", group: "Settings", page: "locked", disabled: true },
];

export const PAGE_COMMANDS: Readonly<Record<string, readonly PaletteCommand[]>> = {
  theme: [
    { id: "light", label: "Light", group: "Theme" },
    { id: "dark", label: "Dark", group: "Theme" },
    { id: "system", label: "System", group: "Theme" },
    { id: "accent", label: "Accent color…", group: "Theme", page: "accent" },
  ],
  accent: [
    { id: "blue", label: "Blue", group: "Accent" },
    { id: "green", label: "Green", group: "Accent" },
    { id: "amber", label: "Amber", group: "Accent" },
  ],
  status: [
    { id: "todo", label: "Todo", group: "Status" },
    { id: "in-progress", label: "In progress", group: "Status" },
    { id: "done", label: "Done", group: "Status" },
  ],
};

export function commandsForPage(page: string | null, query: string): readonly PaletteCommand[] {
  const source = page === null ? ROOT_COMMANDS : (PAGE_COMMANDS[page] ?? []);
  const needle = query.trim().toLowerCase();
  if (needle === "") return source;
  return source.filter((item) => item.label.toLowerCase().includes(needle));
}
