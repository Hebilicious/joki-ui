import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import DetailsPopover from "../popover/fixtures/DetailsPopover.vue";

/** The adopted stylesheets that hold the panels' base rule. */
const panelSheets = () =>
  document.adoptedStyleSheets.filter((sheet) =>
    [...sheet.cssRules].some((rule) => rule instanceof CSSStyleRule && rule.selectorText.includes("data-joki-panel")),
  );

describe("panel styles", () => {
  test("the first panel to open adopts the base styles, once; mounting changes no style and adds no stylesheet link", async () => {
    render(DetailsPopover);
    expect(panelSheets()).toHaveLength(0);
    expect(document.querySelector('link[rel="stylesheet"]')).toBeNull();

    const details = () => screen.getByRole("button", { name: "Details" });
    await userEvent.click(details());
    await screen.findByRole("dialog", { name: "Details" });
    expect(panelSheets()).toHaveLength(1);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(details());
    await screen.findByRole("dialog", { name: "Details" });
    expect(panelSheets()).toHaveLength(1);
  });
});
