import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import OverlayHarness, { type OverlayFamily } from "./fixtures/OverlayHarness.vue";

describe("call-site custom id on *Content parts", () => {
  test.each<{
    readonly family: OverlayFamily;
    readonly controlsPanel: boolean;
    readonly openAction: "button" | "combobox" | "date-picker" | "trigger-menu" | "none";
  }>([
    { family: "dialog", controlsPanel: true, openAction: "button" },
    { family: "alert-dialog", controlsPanel: true, openAction: "button" },
    { family: "popover", controlsPanel: true, openAction: "button" },
    { family: "menu", controlsPanel: true, openAction: "button" },
    { family: "select", controlsPanel: false, openAction: "combobox" },
    { family: "combobox", controlsPanel: false, openAction: "button" },
    { family: "autocomplete", controlsPanel: false, openAction: "button" },
    { family: "hover-card", controlsPanel: true, openAction: "none" },
    { family: "date-picker", controlsPanel: true, openAction: "date-picker" },
    { family: "trigger-menu", controlsPanel: true, openAction: "trigger-menu" },
  ])("$family adopts custom id on content without throwing", async ({ family, controlsPanel, openAction }) => {
    const view = render(OverlayHarness, { props: { family, panelId: "custom-panel" } });
    if (openAction === "button") {
      await userEvent.click(screen.getByRole("button", { name: "Open" }));
    } else if (openAction === "combobox") {
      await userEvent.click(screen.getByRole("combobox"));
    } else if (openAction === "date-picker") {
      await userEvent.click(screen.getByRole("button", { name: "Choose date" }));
    } else if (openAction === "trigger-menu") {
      const input = screen.getByRole("textbox", { name: "Editor" });
      await userEvent.click(input);
      await userEvent.type(input, "@");
    }
    await waitFor(() => {
      const panel = view.container.querySelector("#custom-panel");
      expect(panel).not.toBeNull();
      expect(panel?.getAttribute("data-state")).toBe("open");
    });
    if (controlsPanel) {
      await waitFor(() => {
        const trigger = view.container.querySelector("[aria-controls]");
        expect(trigger?.getAttribute("aria-controls")).toBe("custom-panel");
      });
    }
  });
});
