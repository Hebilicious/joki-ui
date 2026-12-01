// An inline script for the page's head, as an app bundles it from the published joki-ui/early.
import { openDialogOnInput, selectTabsOnInput } from "joki-ui/early";

openDialogOnInput({
  control: 'button[aria-haspopup="dialog"]',
  dialog: "dialog",
  shortcut: (event) => (event.ctrlKey || event.metaKey) && event.key === "k",
  opened: (dialog) => dialog.querySelector("input")?.focus(),
});
selectTabsOnInput();
