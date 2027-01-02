import { openDialogOnInput } from "joki-ui/early";
import { isSearchShortcut } from "vaporpress/behaviors";
import { preloadSearchIndex } from "vaporpress/search";

const themeKey = "joki-ui:theme";
const root = document.documentElement;

const isTheme = (value: string | null): value is "light" | "dark" => value === "light" || value === "dark";

const readStorage = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

const applyTheme = (theme: "light" | "dark"): void => {
  root.dataset["theme"] = theme;
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta !== null) meta.setAttribute("content", theme === "light" ? "#fbfcfd" : "#0a0d10");
};

const savedTheme = readStorage(themeKey);
applyTheme(isTheme(savedTheme) ? savedTheme : "dark");

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest("[data-theme-toggle]") !== null) {
    const next = root.dataset["theme"] === "light" ? "dark" : "light";
    applyTheme(next);
    writeStorage(themeKey, next);
  }
});

addEventListener("storage", (event) => {
  if (event.key === themeKey || event.key === null) {
    const value = readStorage(themeKey);
    applyTheme(isTheme(value) ? value : "dark");
  }
});

openDialogOnInput({
  control: ".search-trigger",
  dialog: "#site-search",
  shortcut: isSearchShortcut,
  onOpen: (dialog) => {
    dialog.querySelector("input")?.focus();
    preloadSearchIndex();
  },
});
