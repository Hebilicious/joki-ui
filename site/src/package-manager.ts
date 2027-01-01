import { onMounted, ref, watch } from "vue";

export const PACKAGE_MANAGERS = [
  { id: "pnpm", verb: "add" },
  { id: "npm", verb: "install" },
  { id: "yarn", verb: "add" },
  { id: "bun", verb: "add" },
] as const;

type PackageManager = (typeof PACKAGE_MANAGERS)[number]["id"];

const STORAGE_KEY = "joki-pm";
const VALID = new Set<string>(PACKAGE_MANAGERS.map((entry) => entry.id));

const current = ref<PackageManager>("pnpm");
let hydrated = false;

export function usePackageManager() {
  onMounted(() => {
    if (hydrated) return;
    hydrated = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && VALID.has(saved)) {
        current.value = saved as PackageManager;
      }
    } catch {
      return;
    }
  });

  watch(current, (next) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      return;
    }
  });

  return current;
}
