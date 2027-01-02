import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import PolymorphicAsHarness from "./fixtures/PolymorphicAsHarness.vue";

describe("polymorphic as semantics (JOKI-142)", () => {

  test("dialog, alert-dialog, and popover triggers/closes with as='div' expose role='button', tabindex, and Enter/Space activation", async () => {
    const view = render(PolymorphicAsHarness);

    const dialogTrigger = screen.getByTestId("dialog-div-trigger");
    expect(dialogTrigger.tagName).toBe("DIV");
    expect(dialogTrigger.getAttribute("role")).toBe("button");
    expect(dialogTrigger.getAttribute("tabindex")).toBe("0");
    expect(dialogTrigger.hasAttribute("type")).toBe(false);

    dialogTrigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Div Dialog" })).toBeTruthy());

    const dialogClose = screen.getByTestId("dialog-div-close");
    expect(dialogClose.getAttribute("role")).toBe("button");
    expect(dialogClose.getAttribute("tabindex")).toBe("0");
    expect(dialogClose.hasAttribute("type")).toBe(false);
    dialogClose.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Div Dialog" })).toBeNull());

    const alertTrigger = screen.getByTestId("alert-div-trigger");
    expect(alertTrigger.getAttribute("role")).toBe("button");
    expect(alertTrigger.getAttribute("tabindex")).toBe("0");
    expect(alertTrigger.hasAttribute("type")).toBe(false);
    alertTrigger.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.getByRole("alertdialog", { name: "Div Alert" })).toBeTruthy());

    const alertClose = screen.getByTestId("alert-div-close");
    expect(alertClose.getAttribute("role")).toBe("button");
    expect(alertClose.getAttribute("tabindex")).toBe("0");
    expect(alertClose.hasAttribute("type")).toBe(false);
    alertClose.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("alertdialog", { name: "Div Alert" })).toBeNull());

    const popoverTrigger = screen.getByTestId("popover-div-trigger");
    expect(popoverTrigger.getAttribute("role")).toBe("button");
    expect(popoverTrigger.getAttribute("tabindex")).toBe("0");
    expect(popoverTrigger.hasAttribute("type")).toBe(false);
    popoverTrigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Div popover" })).toBeTruthy());
    popoverTrigger.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Div popover" })).toBeNull());

    view.unmount();
  });

  test("autocomplete and combobox triggers/clears with as='div' avoid type/disabled leaks and support aria-disabled and keyboard activation", async () => {
    const view = render(PolymorphicAsHarness);

    const autoTrigger = screen.getByTestId("auto-div-trigger");
    const autoClear = screen.getByTestId("auto-div-clear");
    const comboTrigger = screen.getByTestId("combo-div-trigger");
    const comboClear = screen.getByTestId("combo-div-clear");

    for (const el of [autoTrigger, autoClear, comboTrigger, comboClear]) {
      expect(el.tagName).toBe("DIV");
      expect(el.getAttribute("role")).toBe("button");
      expect(el.hasAttribute("type")).toBe(false);
      expect(el.hasAttribute("disabled")).toBe(false);
    }

    autoClear.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("auto-value").textContent).toBe(""));

    comboClear.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.getByTestId("combo-value").textContent).toBe("null"));

    await view.rerender({ disabled: true });
    expect(autoTrigger.hasAttribute("disabled")).toBe(false);
    expect(autoTrigger.getAttribute("aria-disabled")).toBe("true");
    expect(comboTrigger.hasAttribute("disabled")).toBe(false);
    expect(comboTrigger.getAttribute("aria-disabled")).toBe("true");

    view.unmount();
  });

  test("all role='option' parts default to div and JokiSelectOption accepts polymorphic as", async () => {
    const view = render(PolymorphicAsHarness);

    await userEvent.click(screen.getByTestId("select-trigger"));
    const selectDefault = await waitFor(() => {
      const el = screen.getByTestId("select-opt-default");
      expect(el).toBeTruthy();
      return el;
    });
    const selectLi = screen.getByTestId("select-opt-li");
    expect(selectDefault.tagName).toBe("DIV");
    expect(selectDefault.getAttribute("role")).toBe("option");
    expect(selectLi.tagName).toBe("LI");
    expect(selectLi.getAttribute("role")).toBe("option");

    await userEvent.click(screen.getByTestId("auto-div-trigger"));
    const autoOpt = await waitFor(() => screen.getByTestId("auto-opt-0"));
    expect(autoOpt.tagName).toBe("DIV");
    expect(autoOpt.getAttribute("role")).toBe("option");

    await userEvent.click(screen.getByTestId("combo-div-trigger"));
    const comboOpt = await waitFor(() => screen.getByTestId("combo-opt-0"));
    expect(comboOpt.tagName).toBe("DIV");
    expect(comboOpt.getAttribute("role")).toBe("option");

    expect(screen.getByTestId("listbox-opt-default").tagName).toBe("DIV");
    expect(screen.getByTestId("command-opt-default").tagName).toBe("DIV");
    expect(screen.getByTestId("swatch-opt-default").tagName).toBe("DIV");

    view.unmount();
  });

  test("polymorphic parts render custom Vue Components (including RouterLink stubs) without crashing", async () => {
    const view = render(PolymorphicAsHarness);

    const routerButton = screen.getByTestId("router-button");
    expect(routerButton.tagName).toBe("A");
    expect(routerButton.getAttribute("data-router-link")).toBe("/pricing");
    expect(routerButton.hasAttribute("type")).toBe(false);
    await userEvent.click(routerButton);
    expect(screen.getByTestId("button-clicks").textContent).toBe("1");

    const customTrigger = screen.getByTestId("custom-dialog-trigger");
    expect(customTrigger.getAttribute("data-custom-stub")).toBe("true");
    expect(customTrigger.getAttribute("role")).toBe("button");
    expect(customTrigger.hasAttribute("type")).toBe(false);
    customTrigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Custom Dialog" })).toBeTruthy());

    const calNext = screen.getByTestId("custom-cal-next");
    expect(calNext.getAttribute("data-custom-stub")).toBe("true");
    expect(calNext.getAttribute("role")).toBe("button");

    const pagination = screen.getByTestId("custom-pagination");
    expect(pagination.getAttribute("role")).toBe("navigation");
    expect(screen.getByTestId("custom-pagination-item").getAttribute("role")).toBe("listitem");
    expect(screen.getByTestId("router-page-link").getAttribute("data-router-link")).toBe("/page/2");

    view.unmount();
  });
});
