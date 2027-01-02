import { render, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import DetailsPopover from "./fixtures/DetailsPopover.vue";

const details = () => screen.getByRole("button", { name: "Details" });

describe("JokiPopover", () => {
  test("a click on the control opens the panel", async () => {
    render(DetailsPopover);
    await userEvent.click(details());
    await screen.findByRole("dialog", { name: "Details" });
    expect(details().getAttribute("aria-expanded")).toBe("true");
  });

  test("a pointer press outside the panel and its control closes it", async () => {
    render(DetailsPopover);
    await userEvent.click(details());
    await screen.findByRole("dialog", { name: "Details" });
    await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(details().getAttribute("aria-expanded")).toBe("false");
  });

  test("focusOnOpen=false opens the panel without moving focus inside", async () => {
    render(DetailsPopover, { props: { focusOnOpen: false } });
    const trigger = details();
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Details" });
    expect(dialog.contains(document.activeElement)).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  test("an open popover passes the dialog pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("dialog", async (container) => {
      render(DetailsPopover, { container });
      within(container).getByRole("button", { name: "Details" }).focus();
      await userEvent.keyboard("{Enter}");
    });
  });
});
