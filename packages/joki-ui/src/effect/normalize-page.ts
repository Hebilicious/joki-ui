import type { AsyncOptionsPage } from "../combobox/use-async-options.js";

export function normalizeOptionsPage<Item>(result: AsyncOptionsPage<Item>): {
  readonly items: readonly Item[];
  readonly hasMore: boolean;
} {
  return "items" in result
    ? { items: result.items, hasMore: Boolean(result.hasMore) }
    : { items: result, hasMore: false };
}
