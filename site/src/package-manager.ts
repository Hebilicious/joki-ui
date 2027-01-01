import { onMounted, ref, watch } from "vue";

export type PackageManager = "pnpm" | "npm" | "yarn" | "bun";

export interface PackageManagerOption {
  readonly id: PackageManager;
  readonly label: string;
  readonly verb: string;
}

export const PACKAGE_MANAGERS: readonly PackageManagerOption[] = [
  { id: "pnpm", label: "pnpm", verb: "add" },
  { id: "npm", label: "npm", verb: "install" },
  { id: "yarn", label: "yarn", verb: "add" },
  { id: "bun", label: "bun", verb: "add" },
];

const STORAGE_KEY = "joki-pm";
const VALID = new Set<string>(PACKAGE_MANAGERS.map((entry) => entry.id));

const current = ref<PackageManager>("pnpm");
let hydrated = false;

export function formatInstallLine(pm: PackageManager, packages: string): string {
  const option = PACKAGE_MANAGERS.find((entry) => entry.id === pm) ?? PACKAGE_MANAGERS[0]!;
  return `${option.id} ${option.verb} ${packages}`;
}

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
