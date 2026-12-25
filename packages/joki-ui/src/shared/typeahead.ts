/** How long after the last key the typed text starts over. */
export const TYPEAHEAD_RESET_MS = 500;

/** Whether a key press types a character: one printable key, without Ctrl, Meta or Alt. */
export function isTypeaheadKey(event: KeyboardEvent): boolean {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
}

/**
 * Jumps to the item whose label starts with the text typed so far. Keys typed within
 * `TYPEAHEAD_RESET_MS` of each other add up; a later key starts the text over.
 */
export function createTypeahead() {
  let typed = "";
  let typedAt = 0;

  return {
    isTyping(): boolean {
      return typed.length > 0 && Date.now() - typedAt <= TYPEAHEAD_RESET_MS;
    },
    reset(): void {
      typed = "";
      typedAt = 0;
    },
    /**
     * Adds `key` to the typed text and returns the index of the first item, going round from `start`,
     * whose label starts with it, ignoring case. A single character starts after `start`, so pressing
     * the same letter again moves on to the next match; longer text may stay on `start`. A `null` label
     * never matches, for an item that is disabled.
     */
    find(key: string, labels: readonly (string | null)[], start: number): number | undefined {
      const now = Date.now();
      typed = now - typedAt > TYPEAHEAD_RESET_MS ? key : typed + key;
      typedAt = now;
      const text = typed.toLowerCase();
      const first = start + (typed.length === 1 ? 1 : 0);
      const count = labels.length;
      for (let offset = 0; offset < count; offset++) {
        const index = (((first + offset) % count) + count) % count;
        if (labels[index]?.toLowerCase().startsWith(text)) return index;
      }
      return undefined;
    },
  };
}
