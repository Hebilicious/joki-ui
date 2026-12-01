import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";

import SyncedGroups from "./fixtures/SyncedGroups.vue";

const key = "joki-tabs:manager";
const group = (label: string, container: HTMLElement = document.body) => {
  const list = within(container).getByRole("tablist", { name: label });
  return {
    tab: (name: string) => within(list).getByRole("tab", { name }),
    selected: () => within(list).getByRole("tab", { selected: true }).textContent?.trim(),
  };
};
const shows = (label: string, value: string, container?: HTMLElement) =>
  waitFor(() => expect(group(label, container).selected()).toBe(value));

afterEach(() => localStorage.clear());

describe("useSyncedChoice bound to JokiTabs", () => {
  test.each([
    { remember: true, stored: "yarn" },
    { remember: false, stored: null },
  ])("choosing in one group selects the same tab in the other; with remember $remember, localStorage holds $stored", async ({ remember, stored }) => {
    const groups = [
      { label: "Install", values: ["npm", "yarn", "bun"] },
      { label: "Run", values: ["npm", "yarn", "bun"] },
    ];
    render(SyncedGroups, { props: { groups, remember } });
    await userEvent.click(group("Install").tab("yarn"));
    await shows("Run", "yarn");
    expect(localStorage.getItem(key)).toBe(stored);
  });

  test("after a remount, the groups read the choice back from localStorage, and a group without that tab keeps its own", async () => {
    const groups = [
      { label: "Install", values: ["npm", "yarn", "bun"] },
      { label: "Run", values: ["bun", "npm"] },
    ];
    const first = render(SyncedGroups, { props: { groups } });
    await userEvent.click(group("Install").tab("yarn"));
    expect(localStorage.getItem(key)).toBe("yarn");
    first.unmount();

    const second = render(SyncedGroups, { props: { groups } });
    await shows("Install", "yarn");
    expect(group("Run").selected()).toBe("bun");
    // A group that mounts once the choice is known, without its tab, shows its first tab.
    await second.rerender({ groups: [...groups, { label: "Test", values: ["pnpm", "npm"] }] });
    await shows("Test", "pnpm");
    expect(localStorage.getItem(key)).toBe("yarn");
  });

  test("a choice another tab of the browser stores selects its tab here", async () => {
    render(SyncedGroups, { props: { groups: [{ label: "Install", values: ["npm", "yarn", "bun"] }] } });
    // What the browser fires in this page when another of its tabs writes the key.
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: "bun", storageArea: localStorage }));
    await shows("Install", "bun");
  });
});

describe("useSyncedChoice on a server-rendered page", () => {
  test("hydration matches the server HTML, then every group shows the stored choice and the stored choice stays", async () => {
    const props = {
      groups: [
        { label: "Install", values: ["npm", "yarn", "bun"] },
        { label: "Run", values: ["npm", "yarn", "bun"] },
      ],
    };
    localStorage.setItem(key, "yarn");
    // The server cannot read the browser's storage: it renders each group's first tab.
    const html = await renderToHtml("./fixtures/SyncedGroups.vue", props);
    const { container } = await hydrate(SyncedGroups, { html, props });
    await shows("Install", "yarn", container);
    await shows("Run", "yarn", container);
    expect(localStorage.getItem(key)).toBe("yarn");
  });
});
