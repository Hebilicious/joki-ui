/* A choice that every caller with the same key shares on the page, remembered in a storage across pages and kept in
   step across the browser's tabs. Bind it to each `JokiTabs` v-model, and every group with that key shows the same tab:
   the reader's package manager or language, for example. */

import { computed, nextTick, onMounted, onScopeDispose, shallowRef, type ShallowRef, type WritableComputedRef } from "vue";

export interface SyncedChoiceOptions {
  /** Where the choice is remembered: `localStorage` by default, or `null` to share it on the page only. */
  readonly storage?: Storage | null | undefined;
}

interface SharedChoice {
  readonly value: ShallowRef<string | undefined>;
  readonly storage: Storage | null;
  /** How many callers hold the choice. The last one to leave forgets it, and the next caller reads the storage again. */
  callers: number;
  /** Whether the stored value has been read. Until then, an assignment is the page reporting what it shows, not a choice. */
  read: boolean;
}

/** The choices of the page, by key. Created by the first caller, so importing this module runs nothing. */
let choices: Map<string, SharedChoice> | undefined;

/** `localStorage`, or `null` where the browser refuses it, as in a sandboxed frame. */
function localStorageOrNull(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readStored(storage: Storage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function store(storage: Storage | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // A full or refused storage keeps the choice on the page only.
  }
}

/**
 * Returns the choice stored under `key`, shared by every caller with the same key on the page. Call it in a
 * component's setup.
 *
 * The choice is `undefined` until the stored value is read, once the page has mounted, so the server and the
 * hydrating client render the same HTML. An assignment after that is stored; a change another tab of the browser
 * stores arrives here too.
 */
export function useSyncedChoice(key: string, options: SyncedChoiceOptions = {}): WritableComputedRef<string | undefined> {
  // On the server, the page of one request must not share a choice with another's, and no storage exists.
  if (typeof window === "undefined") return computed({ get: () => undefined, set: () => {} });

  choices ??= new Map();
  let shared = choices.get(key);
  if (shared === undefined) {
    const storage = options.storage === undefined ? localStorageOrNull() : options.storage;
    shared = { value: shallowRef(), storage, callers: 0, read: false };
    choices.set(key, shared);
  }
  const choice = shared;
  choice.callers += 1;

  // Another tab of the browser stored a new choice for this key.
  const onStorage = (event: StorageEvent) => {
    if (event.key === key && event.storageArea === choice.storage && event.newValue !== null) {
      choice.value.value = event.newValue;
    }
  };
  window.addEventListener("storage", onStorage);

  // Every component mounted with this one has mounted on the next tick, and each `JokiTabs` among them has reported
  // the tab hydration adopted. The stored value comes after those reports, so none of them replaces it.
  onMounted(() => {
    void nextTick(() => {
      if (choice.read || choices?.get(key) !== choice) return;
      choice.read = true;
      const stored = readStored(choice.storage, key);
      if (stored !== null) choice.value.value = stored;
    });
  });

  onScopeDispose(() => {
    window.removeEventListener("storage", onStorage);
    choice.callers -= 1;
    if (choice.callers === 0) choices?.delete(key);
  });

  return computed({
    get: () => choice.value.value,
    set: (value) => {
      choice.value.value = value;
      if (choice.read && value !== undefined) store(choice.storage, key, value);
    },
  });
}
