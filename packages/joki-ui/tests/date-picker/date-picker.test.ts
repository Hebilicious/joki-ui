import { cleanup, hydrate, render, renderToHtml, waitFor, within } from "@joki-ui/vapor-testing";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import {
  createDatePickerController,
  JokiDatePicker,
  JokiDatePickerClear,
  JokiDatePickerContent,
  JokiDatePickerHint,
  JokiDatePickerInput,
  JokiDatePickerPreset,
  JokiDatePickerTrigger,
} from "../../src/index.ts";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import DatePickerFieldFixture from "./fixtures/DatePickerFieldFixture.vue";
import DatePickerPlayground from "./fixtures/DatePickerPlayground.vue";
import DatePickerSsr from "./fixtures/DatePickerSsr.vue";

const TODAY = "2026-10-16";
const INVALID_DATE = { valid: false, message: "Enter a valid date." };

afterEach(() => {
  cleanup();
});

function inputEl(container: ParentNode, name = "Due date"): HTMLInputElement {
  return within(container as HTMLElement).getByRole("textbox", { name }) as HTMLInputElement;
}

function triggerEl(container: ParentNode): HTMLButtonElement {
  return within(container as HTMLElement).getByRole("button", {
    name: /^Choose dates?/,
  }) as HTMLButtonElement;
}

function dialogEl(container: ParentNode): HTMLElement | null {
  return container.querySelector<HTMLElement>('[role="dialog"]');
}

function dayCell(container: ParentNode, iso: string): HTMLElement {
  const cell = container.querySelector<HTMLElement>(
    `[role="gridcell"][data-value="${iso}"]:not([data-outside])`,
  );
  if (cell === null) throw new Error(`Missing day cell ${iso}`);
  return cell;
}

function statusText(container: ParentNode): string {
  return container.querySelector<HTMLElement>(".status")?.textContent?.trim() ?? "";
}

function submittedText(container: ParentNode): string {
  return container.querySelector<HTMLElement>(".submitted")?.textContent?.trim() ?? "";
}

function describedText(el: HTMLElement): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

function validityOf(el: HTMLInputElement): { valid: boolean; message: string } {
  return { valid: el.validity.valid, message: el.validationMessage };
}

async function typeAndEnter(container: ParentNode, text: string, name?: string): Promise<void> {
  const el = inputEl(container, name);
  await userEvent.click(el);
  await userEvent.clear(el);
  if (text !== "") {
    await userEvent.type(el, text);
  }
  await userEvent.keyboard("{Enter}");
}

describe("JokiDatePicker core behavior", () => {
  test("a typed date in the page's format becomes the value on Enter, and the form submits it as ISO", async () => {
    const view = render(DatePickerPlayground);
    await waitFor(() => expect(describedText(inputEl(view.container))).toBe("MM/DD/YYYY"));
    await typeAndEnter(view.container, "10/20/2026");
    expect(statusText(view.container)).toBe('value:"2026-10-20":input-commit');

    const el = inputEl(view.container);
    await userEvent.clear(el);
    await userEvent.type(el, "dec 3");
    await userEvent.tab();
    expect(el.value).toBe("12/03/2026");

    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["dueDate", "2026-12-03"]]));
  });

  test("text that isn't a date stays as typed and marks the input invalid", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-16" } });
    await typeAndEnter(view.container, "not a date");
    const el = inputEl(view.container);
    expect(el.value).toBe("not a date");
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(el.hasAttribute("data-invalid")).toBe(true);
    expect(view.container.querySelector(".date-picker-root")?.hasAttribute("data-invalid")).toBe(
      true,
    );

    await typeAndEnter(view.container, "10/18/2026");
    expect(el.hasAttribute("aria-invalid")).toBe(false);
    expect(el.value).toBe("10/18/2026");
  });

  test("text that isn't a date blocks the form's submit until it's fixed", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-16" } });
    await typeAndEnter(view.container, "not a date");
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe("");
    expect(validityOf(inputEl(view.container))).toEqual(INVALID_DATE);

    await typeAndEnter(view.container, "10/18/2026");
    expect(validityOf(inputEl(view.container))).toEqual({ valid: true, message: "" });
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["dueDate", "2026-10-18"]]));
  });

  test("clearing text that isn't a date lets the form submit", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-16" } });
    await typeAndEnter(view.container, "not a date");
    await typeAndEnter(view.container, "");
    expect(validityOf(inputEl(view.container))).toEqual({ valid: true, message: "" });
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["dueDate", ""]]));
  });

  test("a message the app set on the input comes back once the text is a date", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-16" } });
    const el = inputEl(view.container);
    el.setCustomValidity("Taken by the server.");
    await typeAndEnter(view.container, "not a date");
    expect(validityOf(el)).toEqual(INVALID_DATE);
    await typeAndEnter(view.container, "10/18/2026");
    expect(el.validationMessage).toBe("Taken by the server.");
  });

  test("the format hint describes the input", async () => {
    const view = render(DatePickerPlayground);
    await waitFor(() => expect(describedText(inputEl(view.container))).toBe("MM/DD/YYYY"));
  });

  test("the trigger opens a dialog with focus on the selected date, and Escape closes it back to the trigger", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-20" } });
    const trigger = triggerEl(view.container);
    expect(trigger.getAttribute("aria-label")).toBe("Choose date, Tuesday, October 20, 2026");
    expect(trigger.getAttribute("data-state")).toBe("closed");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(dialogEl(view.container)).not.toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(trigger.getAttribute("data-state")).toBe("open");
      expect(dialogEl(view.container)?.getAttribute("data-state")).toBe("open");
      expect(document.activeElement).toBe(dayCell(view.container, "2026-10-20"));
    });

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(dialogEl(view.container)).toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(trigger);
    });
  });

  test("with nothing selected, focus goes to today", async () => {
    const view = render(DatePickerPlayground);
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => {
      expect(document.activeElement).toBe(dayCell(view.container, TODAY));
    });
  });

  test("picking a day fills the input, closes the dialog and returns focus to the trigger", async () => {
    const view = render(DatePickerPlayground);
    const trigger = triggerEl(view.container);
    await userEvent.click(trigger);
    await waitFor(() => expect(document.activeElement).toBe(dayCell(view.container, TODAY)));

    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => {
      expect(dialogEl(view.container)).toBeNull();
      expect(inputEl(view.container).value).toBe("10/17/2026");
      expect(document.activeElement).toBe(trigger);
    });

    await userEvent.click(trigger);
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
    await userEvent.click(dayCell(view.container, "2026-10-22"));
    await waitFor(() => {
      expect(dialogEl(view.container)).toBeNull();
      expect(inputEl(view.container).value).toBe("10/22/2026");
    });
  });

  test("with closeOnSelect off, the dialog stays open after a pick", async () => {
    const view = render(DatePickerPlayground, { props: { closeOnSelect: false } });
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
    await userEvent.click(dayCell(view.container, "2026-10-22"));
    expect(inputEl(view.container).value).toBe("10/22/2026");
    expect(dialogEl(view.container)).not.toBeNull();
  });

  test("Alt+ArrowDown in the input opens the calendar", async () => {
    const view = render(DatePickerPlayground);
    inputEl(view.container).focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => {
      expect(dialogEl(view.container)).not.toBeNull();
      expect(document.activeElement).toBe(dayCell(view.container, TODAY));
    });
  });

  test("a typed date opens the calendar on its month", async () => {
    const view = render(DatePickerPlayground);
    await typeAndEnter(view.container, "03/09/2027");
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => {
      const dialog = dialogEl(view.container);
      expect(dialog).not.toBeNull();
      expect(within(dialog!).getByRole("heading").textContent?.trim()).toBe("March 2027");
      expect(document.activeElement).toBe(dayCell(view.container, "2027-03-09"));
    });
  });

  test("a press outside closes the dialog", async () => {
    const view = render(DatePickerPlayground);
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "mouse" }),
    );
    await waitFor(() => expect(dialogEl(view.container)).toBeNull());
  });

  test("a preset selects its value and closes the dialog", async () => {
    const view = render(DatePickerPlayground);
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
    const presetBtn = within(dialogEl(view.container)!).getByRole("button", {
      name: "Christmas 2026",
    });
    expect(presetBtn.getAttribute("data-state")).toBe("unselected");
    expect(presetBtn.getAttribute("aria-pressed")).toBe("false");

    await userEvent.click(presetBtn);
    await waitFor(() => {
      expect(dialogEl(view.container)).toBeNull();
      expect(inputEl(view.container).value).toBe("12/25/2026");
      expect(statusText(view.container)).toBe("open:false:preset-press");
    });

    await userEvent.click(triggerEl(view.container));
    await waitFor(() => {
      const reopenedPreset = within(dialogEl(view.container)!).getByRole("button", {
        name: "Christmas 2026",
      });
      expect(reopenedPreset.getAttribute("data-state")).toBe("selected");
      expect(reopenedPreset.getAttribute("aria-pressed")).toBe("true");
    });
  });

  test("Clear empties the value and focuses the input", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-20" } });
    const clearBtn = within(view.container).getByRole("button", { name: "Clear" });
    expect(clearBtn.getAttribute("data-state")).toBe("filled");

    await userEvent.click(clearBtn);
    expect(inputEl(view.container).value).toBe("");
    expect(document.activeElement).toBe(inputEl(view.container));
    expect(clearBtn.getAttribute("data-state")).toBe("empty");
    expect(statusText(view.container)).toBe("value:null:clear-press");
  });

  test("a form reset puts the default value back", async () => {
    const view = render(DatePickerPlayground, { props: { initialValue: "2026-10-20" } });
    await typeAndEnter(view.container, "11/01/2026");
    expect(inputEl(view.container).value).toBe("11/01/2026");

    await userEvent.click(within(view.container).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(inputEl(view.container).value).toBe("10/20/2026"));

    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["dueDate", "2026-10-20"]]));
  });

  test("a required date picker blocks an empty submit", async () => {
    const view = render(DatePickerPlayground, { props: { required: true } });
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe("");
    expect(document.activeElement).toBe(inputEl(view.container));
  });

  test("days past min and max can't be typed or picked", async () => {
    const view = render(DatePickerPlayground, {
      props: { min: "2026-10-10", max: "2026-10-25" },
    });
    await typeAndEnter(view.container, "10/26/2026");
    expect(inputEl(view.container).getAttribute("aria-invalid")).toBe("true");
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
    expect(dayCell(view.container, "2026-10-26").getAttribute("aria-disabled")).toBe("true");
  });

  test("German reads and writes dates day first", async () => {
    const view = render(DatePickerPlayground, { props: { lang: "de" } });
    await waitFor(() => expect(describedText(inputEl(view.container))).toBe("TT.MM.JJJJ"));
    await typeAndEnter(view.container, "3.12.2026");
    expect(inputEl(view.container).value).toBe("03.12.2026");
  });

  test("dismissible false keeps the dialog open and emits dismissAttempt on Escape and outside press", async () => {
    const view = render(DatePickerPlayground, { props: { dismissible: false } });
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());

    await userEvent.keyboard("{Escape}");
    expect(dialogEl(view.container)).not.toBeNull();
    expect(view.container.querySelector(".dismiss-log")?.textContent).toBe("escape-key");

    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "mouse" }),
    );
    await waitFor(() => {
      expect(dialogEl(view.container)).not.toBeNull();
      expect(view.container.querySelector(".dismiss-log")?.textContent).toBe(
        "escape-key,outside-press",
      );
    });
  });

  test("keepMounted keeps the dialog in the DOM hidden when closed and openChangeComplete tracks transitions", async () => {
    const view = render(DatePickerPlayground, { props: { keepMounted: true } });
    const panel = view.container.querySelector<HTMLElement>('[role="dialog"]');
    expect(panel).not.toBeNull();
    expect(panel?.hasAttribute("hidden")).toBe(true);
    expect(panel?.getAttribute("data-state")).toBe("closed");

    await userEvent.click(triggerEl(view.container));
    await waitFor(() => {
      expect(panel?.hasAttribute("hidden")).toBe(false);
      expect(panel?.getAttribute("data-state")).toBe("open");
      expect(view.container.querySelector(".complete-log")?.textContent).toBe("true");
    });

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(panel?.hasAttribute("hidden")).toBe(true);
      expect(panel?.getAttribute("data-state")).toBe("closed");
      expect(view.container.querySelector(".complete-log")?.textContent).toBe("true,false");
    });
  });

  test("controller opens, closes, sets value, reveals month, and clears imperatively", async () => {
    const controller = createDatePickerController();
    const view = render(DatePickerPlayground, { props: { controller } });
    expect(controller.isOpen()).toBe(false);
    expect(controller.getValue()).toBeNull();

    expect(controller.setValue("2027-03-09")).toBe(true);
    await waitFor(() => {
      expect(controller.getValue()).toBe("2027-03-09");
      expect(controller.getMonth()).toBe("2027-03");
      expect(inputEl(view.container).value).toBe("03/09/2027");
    });

    expect(controller.open()).toBe(true);
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
    expect(controller.close()).toBe(true);
    await waitFor(() => expect(dialogEl(view.container)).toBeNull());

    expect(controller.clear()).toBe(true);
    await waitFor(() => expect(controller.getValue()).toBeNull());
  });

  test("renders default input, trigger, and calendar content without custom children", async () => {
    const view = render(JokiDatePicker, { props: { today: TODAY, defaultValue: "2026-10-20" } });
    const input = view.container.querySelector<HTMLInputElement>('input[type="text"]');
    expect(input?.value).toBe("10/20/2026");
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());
  });
});

describe("JokiDatePicker range mode", () => {
  test("picking a start and an end fills both inputs and closes after the end", async () => {
    const view = render(DatePickerPlayground, { props: { mode: "range" } });
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());

    await userEvent.click(dayCell(view.container, "2026-10-12"));
    expect(inputEl(view.container, "Start date").value).toBe("10/12/2026");
    expect(dialogEl(view.container)).not.toBeNull();

    await userEvent.click(dayCell(view.container, "2026-10-15"));
    await waitFor(() => {
      expect(dialogEl(view.container)).toBeNull();
      expect(inputEl(view.container, "End date").value).toBe("10/15/2026");
      expect(statusText(view.container)).toBe("open:false:item-press");
    });

    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(
      JSON.stringify([
        ["start", "2026-10-12"],
        ["end", "2026-10-15"],
      ]),
    );
  });

  test("Escape cancels an active range anchor before closing the dialog on a second Escape", async () => {
    const view = render(DatePickerPlayground, { props: { mode: "range" } });
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => expect(dialogEl(view.container)).not.toBeNull());

    await userEvent.click(dayCell(view.container, "2026-10-12"));
    expect(inputEl(view.container, "Start date").value).toBe("10/12/2026");
    expect(dialogEl(view.container)).not.toBeNull();

    within(dialogEl(view.container)!).getByRole("button", { name: "Next month" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(dialogEl(view.container)).not.toBeNull();
    expect(inputEl(view.container, "Start date").value).toBe("");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(dialogEl(view.container)).toBeNull();
      expect(document.activeElement).toBe(triggerEl(view.container));
    });
  });

  test("an out-of-bounds end date cannot be committed by subsequently entering a valid start date", async () => {
    const view = render(DatePickerPlayground, {
      props: { mode: "range", min: "2026-10-10", max: "2026-10-25" },
    });
    await typeAndEnter(view.container, "10/28/2026", "End date");
    expect(inputEl(view.container, "End date").getAttribute("aria-invalid")).toBe("true");

    await typeAndEnter(view.container, "10/14/2026", "Start date");
    expect(inputEl(view.container, "Start date").hasAttribute("aria-invalid")).toBe(false);
    expect(inputEl(view.container, "End date").getAttribute("aria-invalid")).toBe("true");
    expect(inputEl(view.container, "End date").value).toBe("10/28/2026");
    expect(statusText(view.container)).toBe("");

    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe("");
  });

  test("clearing one end of a controlled range keeps the remaining end and anchor intact", async () => {
    const view = render(DatePickerPlayground, {
      props: {
        mode: "range",
        controlled: true,
        initialValue: ["2026-10-12", "2026-10-15"],
      },
    });
    await typeAndEnter(view.container, "", "End date");
    await waitFor(() => {
      expect(inputEl(view.container, "Start date").value).toBe("10/12/2026");
      expect(inputEl(view.container, "End date").value).toBe("");
    });
    await userEvent.click(triggerEl(view.container));
    await waitFor(() => {
      expect(dayCell(view.container, "2026-10-12").hasAttribute("data-range-start")).toBe(true);
    });
  });

  test("each end can be typed, and the value changes once both are set", async () => {
    const view = render(DatePickerPlayground, { props: { mode: "range" } });
    await typeAndEnter(view.container, "10/20/2026", "Start date");
    expect(statusText(view.container)).toBe("");

    await typeAndEnter(view.container, "10/23/2026", "End date");
    expect(statusText(view.container)).toBe('value:["2026-10-20","2026-10-23"]:input-commit');
  });

  test("an end before the start is invalid", async () => {
    const view = render(DatePickerPlayground, {
      props: { mode: "range", initialValue: ["2026-10-20", "2026-10-23"] },
    });
    await typeAndEnter(view.container, "10/10/2026", "End date");
    expect(inputEl(view.container, "End date").getAttribute("aria-invalid")).toBe("true");
  });

  test("an end that isn't a date blocks the form's submit until it's fixed", async () => {
    const view = render(DatePickerPlayground, {
      props: { mode: "range", initialValue: ["2026-10-20", "2026-10-23"] },
    });
    await typeAndEnter(view.container, "not a date", "End date");
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe("");
    expect(validityOf(inputEl(view.container, "End date"))).toEqual(INVALID_DATE);
    expect(inputEl(view.container, "Start date").hasAttribute("aria-invalid")).toBe(false);

    await typeAndEnter(view.container, "10/25/2026", "End date");
    expect(validityOf(inputEl(view.container, "End date"))).toEqual({ valid: true, message: "" });
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(
      JSON.stringify([
        ["start", "2026-10-20"],
        ["end", "2026-10-25"],
      ]),
    );
  });
});

describe("JokiDatePicker inside JokiField", () => {
  test("the field's label names the input, and the format hint and its description describe it", async () => {
    const view = render(DatePickerFieldFixture);
    await waitFor(() =>
      expect(describedText(inputEl(view.container))).toBe(
        "MM/DD/YYYY When the task must be finished.",
      ),
    );
  });

  test("the date submits under the field's name", async () => {
    const view = render(DatePickerFieldFixture);
    await typeAndEnter(view.container, "10/20/2026");
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["dueDate", "2026-10-20"]]));
  });

  test("a disabled field disables the input and the trigger", () => {
    const view = render(DatePickerFieldFixture, { props: { disabled: true } });
    expect(inputEl(view.container).disabled).toBe(true);
    expect(triggerEl(view.container).disabled).toBe(true);
    expect(view.container.querySelector(".date-picker")?.hasAttribute("data-disabled")).toBe(true);
  });

  test("a required date left empty shows the field's error, which describes the input", async () => {
    const view = render(DatePickerFieldFixture, { props: { required: true } });
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    const error = view.container.querySelector<HTMLElement>(".field-error");
    await waitFor(() => expect(error).not.toBeNull());
    const el = inputEl(view.container);
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(el);
    const message = error?.textContent?.trim() ?? "";
    expect(message).not.toBe("");
    expect(describedText(el)).toBe(`MM/DD/YYYY When the task must be finished. ${message}`);
    expect(submittedText(view.container)).toBe("");

    await typeAndEnter(view.container, "10/20/2026");
    await waitFor(() => {
      expect(view.container.querySelector(".field-error")).toBeNull();
      expect(el.hasAttribute("aria-invalid")).toBe(false);
    });
    expect(describedText(el)).toBe("MM/DD/YYYY When the task must be finished.");
  });

  test("text that isn't a date shows the field's error until it's fixed", async () => {
    const view = render(DatePickerFieldFixture);
    await typeAndEnter(view.container, "not a date");
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    await waitFor(() => {
      const error = view.container.querySelector<HTMLElement>(".field-error");
      expect(error?.textContent?.trim()).toBe(INVALID_DATE.message);
      expect(view.container.querySelector(".field")?.hasAttribute("data-invalid")).toBe(true);
    });
    expect(validityOf(inputEl(view.container))).toEqual(INVALID_DATE);
    expect(submittedText(view.container)).toBe("");

    const el = inputEl(view.container);
    await userEvent.clear(el);
    await userEvent.type(el, "10/20/2026");
    await userEvent.tab();
    await waitFor(() => {
      expect(view.container.querySelector(".field-error")).toBeNull();
      expect(view.container.querySelector(".field")?.hasAttribute("data-invalid")).toBe(false);
    });
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["dueDate", "2026-10-20"]]));
  });

  test("removing a date picker whose text isn't a date leaves the field valid and restores input validity", async () => {
    const view = render(DatePickerFieldFixture);
    const el = inputEl(view.container);
    el.setCustomValidity("Caller error.");
    await userEvent.click(el);
    await userEvent.type(el, "not a date");
    await userEvent.tab();
    expect(el.validationMessage).toBe(INVALID_DATE.message);
    await userEvent.click(within(view.container).getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(view.container.querySelector(".field-error")).not.toBeNull());

    await userEvent.click(within(view.container).getByRole("button", { name: "Remove date picker" }));
    await waitFor(() => {
      expect(view.container.querySelector(".date-picker")).toBeNull();
      expect(view.container.querySelector(".field-error")).toBeNull();
      expect(view.container.querySelector(".field")?.hasAttribute("data-invalid")).toBe(false);
    });
    expect(el.validationMessage).toBe("Caller error.");
  });
});

describe("JokiDatePicker WAI-ARIA patterns and family guards", () => {
  test("passes the dialog WAI-ARIA pattern in both LTR and RTL for single and range modes", async () => {
    for (const mode of ["single", "range"] as const) {
      await checkPatternInBothDirections("dialog", async (container) => {
        render(DatePickerPlayground, { container, props: { mode } });
        await userEvent.click(triggerEl(container));
        await waitFor(() => expect(dialogEl(container)).not.toBeNull());
        return container.querySelector(".date-picker-root")!;
      });
    }
  });

  test("passes the calendar WAI-ARIA pattern in both LTR and RTL inside the open dialog", async () => {
    for (const mode of ["single", "range"] as const) {
      await checkPatternInBothDirections("calendar", async (container) => {
        render(DatePickerPlayground, { container, props: { mode, closeOnSelect: false } });
        await userEvent.click(triggerEl(container));
        await waitFor(() => expect(dialogEl(container)).not.toBeNull());
        return dialogEl(container)!;
      });
    }
  });

  test("parts used outside JokiDatePicker throw clear family errors", () => {
    const cases: readonly [string, unknown, Record<string, unknown> | undefined][] = [
      ["<JokiDatePickerInput> must be used inside <JokiDatePicker>", JokiDatePickerInput, undefined],
      [
        "<JokiDatePickerTrigger> must be used inside <JokiDatePicker>",
        JokiDatePickerTrigger,
        undefined,
      ],
      [
        "<JokiDatePickerContent> must be used inside <JokiDatePicker>",
        JokiDatePickerContent,
        undefined,
      ],
      ["<JokiDatePickerHint> must be used inside <JokiDatePicker>", JokiDatePickerHint, undefined],
      ["<JokiDatePickerClear> must be used inside <JokiDatePicker>", JokiDatePickerClear, undefined],
      [
        "<JokiDatePickerPreset> must be used inside <JokiDatePicker>",
        JokiDatePickerPreset,
        { value: "2026-10-20" },
      ],
    ];

    for (const [message, Component, props] of cases) {
      expect(() => render(Component as never, props ? { props } : undefined)).toThrow(message);
      cleanup();
    }
  });
});

describe("JokiDatePicker on the server", () => {
  test("hydrates without mismatches for empty and valued single and range pickers", async () => {
    for (const props of [
      { mode: "single" as const },
      { mode: "single" as const, defaultValue: "2026-10-20" },
      { mode: "range" as const },
      { mode: "range" as const, defaultValue: ["2026-10-12", "2026-10-15"] as [string, string] },
    ]) {
      const html = await renderToHtml("./fixtures/DatePickerSsr.vue", props);
      const { container } = await hydrate(DatePickerSsr, { html, props });
      if (props.mode === "single") {
        expect(inputEl(container).value).toBe(props.defaultValue ? "10/20/2026" : "");
      } else {
        expect(inputEl(container, "Start date").value).toBe(props.defaultValue ? "10/12/2026" : "");
        expect(inputEl(container, "End date").value).toBe(props.defaultValue ? "10/15/2026" : "");
      }
      cleanup();
    }
  });

  test("the server markup submits the defaults and validates before hydration", async () => {
    const htmlWithDefault = await renderToHtml("./fixtures/DatePickerSsr.vue", {
      mode: "range",
      defaultValue: ["2026-10-12", "2026-10-15"],
    });
    const host = document.body.appendChild(document.createElement("div"));
    host.innerHTML = htmlWithDefault;
    const form = host.querySelector("form")!;
    expect([...new FormData(form).entries()]).toEqual([
      ["start", "2026-10-12"],
      ["end", "2026-10-15"],
    ]);
    host.remove();

    const htmlRequired = await renderToHtml("./fixtures/DatePickerSsr.vue", { required: true });
    const reqHost = document.body.appendChild(document.createElement("div"));
    reqHost.innerHTML = htmlRequired;
    expect(reqHost.querySelector("form")!.checkValidity()).toBe(false);
    expect(reqHost.querySelector('input[type="text"][required]')).not.toBeNull();
    reqHost.remove();
  });

  test("date-picker: text typed before hydration stays", async () => {
    const props = { mode: "single" as const, today: TODAY };
    const html = await renderToHtml("./fixtures/DatePickerSsr.vue", props);
    const { container } = await hydrate(DatePickerSsr, {
      html,
      props,
      beforeHydrate(root) {
        const input = root.querySelector<HTMLInputElement>('input[type="text"]')!;
        input.focus();
        input.value = "04";
      },
    });
    expect(inputEl(container).value).toBe("04");
  });

  test("adopts and commits a complete date typed and blurred before hydration", async () => {
    const props = { mode: "single" as const, today: TODAY };
    const html = await renderToHtml("./fixtures/DatePickerSsr.vue", props);
    const { container } = await hydrate(DatePickerSsr, {
      html,
      props,
      beforeHydrate(root) {
        const input = root.querySelector<HTMLInputElement>('input[type="text"]')!;
        input.value = "10/20/2026";
      },
    });
    await waitFor(() => {
      expect(inputEl(container).value).toBe("10/20/2026");
      const hidden = container.querySelector<HTMLInputElement>('input[type="hidden"]');
      expect(hidden?.value).toBe("2026-10-20");
    });
  });
});
