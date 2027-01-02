import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import CancelableEventsHarness from "./fixtures/CancelableEventsHarness.vue";

function readLog(): string[] {
  return JSON.parse(screen.getByTestId("event-log").textContent ?? "[]") as string[];
}

async function clearLog(): Promise<void> {
  await userEvent.click(screen.getByTestId("btn-clear-log"));
}

describe("cancelable valueChange/openChange events and trigger focus() exposes (JOKI-158)", () => {
  test("CollapsibleTrigger, AccordionTrigger, ComboboxTrigger, and AutocompleteTrigger expose focus()", async () => {
    const view = render(CancelableEventsHarness);

    await userEvent.click(screen.getByTestId("btn-focus-collapsible"));
    expect(document.activeElement).toBe(screen.getByTestId("collapsible-trigger"));

    await userEvent.click(screen.getByTestId("btn-focus-accordion"));
    expect(document.activeElement).toBe(screen.getByTestId("accordion-trigger"));

    await userEvent.click(screen.getByTestId("btn-focus-combobox"));
    expect(document.activeElement).toBe(screen.getByTestId("combo-trigger"));

    await userEvent.click(screen.getByTestId("btn-focus-autocomplete"));
    expect(document.activeElement).toBe(screen.getByTestId("auto-trigger"));

    view.unmount();
  });

  test("Wave-1/2 popup and disclosure families emit openChange/valueChange before update:* and honor details.cancel()", async () => {
    const view = render(CancelableEventsHarness, { props: { cancel: true } });

    const clickPopups = [
      { trigger: "dialog-trigger", role: "dialog", name: "Dialog title", logKey: "dialog" },
      { trigger: "alert-trigger", role: "alertdialog", name: "Alert title", logKey: "alert" },
      { trigger: "drawer-trigger", role: "dialog", name: "Drawer title", logKey: "drawer" },
      { trigger: "popover-trigger", role: "dialog", name: "Popover panel", logKey: "popover" },
      { trigger: "menu-trigger", role: "menu", name: "Menu panel", logKey: "menu" },
    ] as const;

    for (const { trigger, role, name, logKey } of clickPopups) {
      await userEvent.click(screen.getByTestId(trigger));
      expect(screen.queryByRole(role, { name })).toBeNull();
      expect(readLog()).toContain(`${logKey}:before:true`);
      expect(readLog()).not.toContain(`${logKey}:update:true`);
    }

    await userEvent.hover(screen.getByTestId("tooltip-trigger"));
    await waitFor(() => expect(readLog()).toContain("tooltip:before:true"));
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(readLog()).not.toContain("tooltip:update:true");

    await userEvent.hover(screen.getByTestId("hovercard-trigger"));
    await waitFor(() => expect(readLog()).toContain("hovercard:before:true"));
    expect(screen.queryByRole("region", { name: "Hover card panel" })).toBeNull();
    expect(readLog()).not.toContain("hovercard:update:true");

    await userEvent.click(screen.getByTestId("collapsible-trigger"));
    await waitFor(() => expect(screen.getByTestId("collapsible-trigger").getAttribute("data-state")).toBe("closed"));
    expect(readLog()).toContain("collapsible:before:true");
    expect(readLog()).not.toContain("collapsible:update:true");

    await userEvent.click(screen.getByTestId("accordion-trigger"));
    expect(screen.getByTestId("accordion-trigger").getAttribute("data-state")).toBe("closed");
    expect(readLog()).toContain('accordion:before:["a"]');
    expect(readLog()).not.toContain('accordion:update:["a"]');

    await userEvent.click(screen.getByTestId("select-trigger"));
    expect(screen.queryByRole("listbox", { name: "Select list" })).toBeNull();
    expect(readLog()).toContain("select-open:before:true");

    await userEvent.click(screen.getByTestId("combo-trigger"));
    expect(screen.queryByRole("listbox", { name: "Combo list" })).toBeNull();
    expect(readLog()).toContain("combo-open:before:true");

    await userEvent.click(screen.getByTestId("auto-trigger"));
    expect(screen.queryByRole("listbox", { name: "Auto list" })).toBeNull();
    expect(readLog()).toContain("auto-open:before:true");

    await clearLog();
    await view.rerender({ cancel: false });

    await userEvent.click(screen.getByTestId("popover-trigger"));
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Popover panel" })).toBeTruthy());
    expect(readLog()).toEqual(["popover:before:true", "popover:update:true"]);

    view.unmount();
  });

  test("Wave-1/2 value families emit valueChange/pressedChange before update:* and honor details.cancel()", async () => {
    const view = render(CancelableEventsHarness, { props: { cancel: true } });

    const valueControls = [
      { target: "tab-two", checkEl: "tab-one", attr: "aria-selected", expected: "true", key: "tabs", next: '"two"' },
      { target: "checkbox", checkEl: "checkbox", attr: "aria-checked", expected: "false", key: "checkbox", next: "true" },
      { target: "cbg-a", checkEl: "cbg-a", attr: "aria-checked", expected: "false", key: "checkbox-group", next: '["a"]' },
      { target: "radio-pro", checkEl: "radio-pro", attr: "aria-checked", expected: "false", key: "radio", next: '"pro"' },
      { target: "switch", checkEl: "switch", attr: "aria-checked", expected: "false", key: "switch", next: "true" },
      { target: "seg-grid", checkEl: "seg-grid", attr: "aria-checked", expected: "false", key: "segmented", next: '"grid"' },
      { target: "toggle", checkEl: "toggle", attr: "aria-pressed", expected: "false", key: "toggle", next: "true" },
      { target: "tg-italic", checkEl: "tg-italic", attr: "aria-pressed", expected: "false", key: "toggle-group", next: '["italic"]' },
    ] as const;

    for (const { target, checkEl, attr, expected, key, next } of valueControls) {
      await userEvent.click(screen.getByTestId(target));
      expect(screen.getByTestId(checkEl).getAttribute(attr)).toBe(expected);
      expect(readLog()).toContain(`${key}:before:${next}`);
      expect(readLog()).not.toContain(`${key}:update:${next}`);
    }

    const textarea = screen.getByTestId("textarea") as HTMLTextAreaElement;
    await userEvent.click(textarea);
    await userEvent.keyboard("!");
    expect(textarea.value).toBe("hi");
    expect(readLog()).toContain('textarea:before:"hi!"');
    expect(readLog()).not.toContain('textarea:update:"hi!"');

    const treeItem = screen.getByRole("treeitem", { name: "src" });
    await userEvent.click(treeItem);
    expect(treeItem.getAttribute("aria-selected")).toBe("false");
    expect(treeItem.getAttribute("aria-expanded")).toBe("false");
    expect(readLog()).toContain('tree-val:before:"src"');
    expect(readLog()).not.toContain('tree-val:update:"src"');

    await clearLog();
    await view.rerender({ cancel: false });

    await userEvent.click(screen.getByTestId("switch"));
    expect(screen.getByTestId("switch").getAttribute("aria-checked")).toBe("true");
    expect(readLog()).toEqual(["switch:before:true", "switch:update:true"]);

    view.unmount();
  });

  test("Select and Combobox valueChange fires before update:modelValue and cancels selection cleanly", async () => {
    const view = render(CancelableEventsHarness, { props: { cancel: false, cancelValue: true } });

    await userEvent.click(screen.getByTestId("select-trigger"));
    const canceledSelectOpt = await waitFor(() => screen.getByTestId("select-opt-0"));
    const beforeSelectCancel = readLog().length;
    await userEvent.click(canceledSelectOpt);
    const selectCancelDelta = readLog().slice(beforeSelectCancel);
    expect(selectCancelDelta).toContain('select-val:before:"alpha"');
    expect(selectCancelDelta).not.toContain('select-val:update:"alpha"');

    await userEvent.click(screen.getByTestId("combo-trigger"));
    const canceledComboOpt = await waitFor(() => screen.getByTestId("combo-opt-0"));
    const beforeComboCancel = readLog().length;
    await userEvent.click(canceledComboOpt);
    const comboCancelDelta = readLog().slice(beforeComboCancel);
    expect(comboCancelDelta).toContain('combo-val:before:"alpha"');
    expect(comboCancelDelta).not.toContain('combo-val:update:"alpha"');
    expect((screen.getByTestId("combo-input") as HTMLInputElement).value).toBe("");

    await view.rerender({ cancel: false, cancelValue: false });

    await userEvent.click(screen.getByTestId("select-trigger"));
    const selectOpt = await waitFor(() => screen.getByTestId("select-opt-0"));
    const beforeSelect = readLog().length;
    await userEvent.click(selectOpt);
    const selectDelta = readLog().slice(beforeSelect);
    expect(selectDelta).toContain('select-val:before:"alpha"');
    expect(selectDelta).toContain('select-val:update:"alpha"');
    expect(selectDelta.indexOf('select-val:before:"alpha"')).toBeLessThan(
      selectDelta.indexOf('select-val:update:"alpha"'),
    );

    await userEvent.click(screen.getByTestId("combo-trigger"));
    const comboOpt = await waitFor(() => screen.getByTestId("combo-opt-0"));
    const beforeCombo = readLog().length;
    await userEvent.click(comboOpt);
    const comboDelta = readLog().slice(beforeCombo);
    expect(comboDelta).toContain('combo-val:before:"alpha"');
    expect(comboDelta).toContain('combo-val:update:"alpha"');
    expect(comboDelta.indexOf('combo-val:before:"alpha"')).toBeLessThan(
      comboDelta.indexOf('combo-val:update:"alpha"'),
    );

    await view.rerender({ cancel: false, cancelValue: true });
    const comboInput = screen.getByTestId("combo-input") as HTMLInputElement;
    const beforeDeleteClear = readLog().length;
    await userEvent.clear(comboInput);
    const deleteClearDelta = readLog().slice(beforeDeleteClear);
    expect(deleteClearDelta).toContain("combo-val:before:null");
    expect(deleteClearDelta).not.toContain("combo-val:update:null");

    view.unmount();
  });

  test("Autocomplete Enter still emits @submit and honors preventDefault() when closing is canceled", async () => {
    const view = render(CancelableEventsHarness, { props: { cancel: false, cancelAutoClose: true } });

    const autoInput = screen.getByTestId("auto-input") as HTMLInputElement;
    await userEvent.click(autoInput);
    await userEvent.keyboard("z");
    await waitFor(() => expect(screen.getByRole("listbox", { name: "Auto list" })).toBeTruthy());

    const beforeEnter = readLog().length;
    await userEvent.keyboard("{Enter}");
    const enterDelta = readLog().slice(beforeEnter);

    expect(screen.getByRole("listbox", { name: "Auto list" })).toBeTruthy();
    expect(enterDelta).toContain('auto:submit:"z"');
    expect(enterDelta).toContain("auto-open:before:false");
    expect(enterDelta).not.toContain("auto:form-submit");

    view.unmount();
  });
});
