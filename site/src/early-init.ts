import { openDialogOnInput } from "joki-ui/early";
import { isSearchShortcut } from "vaporpress/behaviors";
import { preloadSearchIndex } from "vaporpress/search";

const themeKey = "joki-ui:theme";
const dirKey = "joki-ui:dir";
const root = document.documentElement;

const isTheme = (value: string | null): value is "light" | "dark" => value === "light" || value === "dark";
const isDir = (value: string | null): value is "ltr" | "rtl" => value === "ltr" || value === "rtl";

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
  if (meta !== null) meta.setAttribute("content", theme === "light" ? "#f8fafc" : "#080a0f");
};

const applyDir = (dir: "ltr" | "rtl"): void => {
  root.dir = dir;
  root.dataset["dir"] = dir;
};

const savedTheme = readStorage(themeKey);
applyTheme(isTheme(savedTheme) ? savedTheme : "dark");

const savedDir = readStorage(dirKey);
applyDir(isDir(savedDir) ? savedDir : "ltr");

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest("[data-theme-toggle]") !== null) {
    const next = root.dataset["theme"] === "light" ? "dark" : "light";
    applyTheme(next);
    writeStorage(themeKey, next);
    return;
  }
  if (event.target.closest("[data-dir-toggle]") !== null) {
    const next = root.dir === "rtl" ? "ltr" : "rtl";
    applyDir(next);
    writeStorage(dirKey, next);
  }
});

addEventListener("storage", (event) => {
  if (event.key === themeKey || event.key === null) {
    const value = readStorage(themeKey);
    applyTheme(isTheme(value) ? value : "dark");
  }
  if (event.key === dirKey || event.key === null) {
    const value = readStorage(dirKey);
    applyDir(isDir(value) ? value : "ltr");
  }
});

openDialogOnInput({
  control: ".search-trigger",
  dialog: "#site-search",
  shortcut: isSearchShortcut,
  opened: (dialog) => {
    dialog.querySelector("input")?.focus();
    preloadSearchIndex();
  },
});
