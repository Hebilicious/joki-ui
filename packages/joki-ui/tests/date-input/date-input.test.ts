import { cleanup, hydrate, render, renderToHtml, waitFor, within } from "@joki-ui/vapor-testing";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { nextTick } from "vue";
import {
  JokiDateInputSegment,
  createDateInputController,
} from "../../src/index.ts";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { accessibleName, danglingReferences, tabStops } from "../shared/support/pattern-dom.ts";
import DateInputPlayground from "./fixtures/DateInputPlayground.vue";
import DateInputSsr from "./fixtures/DateInputSsr.vue";

afterEach(() => {
  cleanup();
});

function groupEl(container: ParentNode): HTMLElement {
  return container.querySelector<HTMLElement>('[data-testid="date-root"], [data-testid="ssr-root"]')!;
}

function segmentEl(container: ParentNode, type: string): HTMLInputElement {
  const el = container.querySelector<HTMLInputElement>(
    `[role="spinbutton"][data-type="${type}"]`,
  );
  if (el === null) throw new Error(`Missing segment "${type}"`);
  return el;
}

function shownText(container: ParentNode): string {
  const root = groupEl(container);
  let out = "";
  for (const child of root.children) {
    if (child instanceof HTMLInputElement && child.type === "hidden") continue;
    if (child instanceof HTMLInputElement) out += child.value;
    else out += child.textContent ?? "";
  }
  return out;
}

function submittedText(container: ParentNode): string {
  return container.querySelector<HTMLElement>('output[aria-label="Submitted"]')?.textContent ?? "";
}

function lastChangeText(container: ParentNode): string {
  return container.querySelector<HTMLElement>('[data-testid="last-change"]')?.textContent ?? "";
}

function changesText(container: ParentNode): string {
  return container.querySelector<HTMLElement>('[data-testid="changes"]')?.textContent ?? "";
}

function dispatchPaste(target: HTMLElement, text: string): void {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  target.dispatchEvent(
    new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData,
    }),
  );
}

describe("JokiDateInput core behavior", () => {
  test("each unit is a spinbutton in the locale's order", () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    const root = groupEl(view.container);
    expect(within(root).getAllByRole("spinbutton")).toHaveLength(3);
    expect(shownText(view.container)).toBe("11/02/2026");
    expect(root.getAttribute("data-state")).toBe("filled");

    const month = segmentEl(view.container, "month");
    expect(month.getAttribute("aria-valuenow")).toBe("11");
    expect(month.getAttribute("aria-valuemin")).toBe("1");
    expect(month.getAttribute("aria-valuemax")).toBe("12");
    expect(month.getAttribute("aria-valuetext")).toBe("11");
    expect(month.getAttribute("data-state")).toBe("filled");
  });

  test("another locale orders the segments its own way", () => {
    const gb = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-GB" },
    });
    expect(shownText(gb.container)).toBe("02/11/2026");
    gb.unmount();

    const de = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "de-DE" },
    });
    expect(shownText(de.container)).toBe("02.11.2026");
  });

  test("typing fills each segment, moves on and reports the date once", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });
    expect(groupEl(view.container).getAttribute("data-state")).toBe("empty");

    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("11042026");

    expect(shownText(view.container)).toBe("11/04/2026");
    expect(groupEl(view.container).getAttribute("data-state")).toBe("filled");
    expect(changesText(view.container)).toBe("2026-11-04:input-change");
  });

  test("a press on the box or between segments focuses the nearest segment", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    const root = groupEl(view.container);
    const box = root.getBoundingClientRect();
    const clickAt = (clientX: number, clientY: number) => {
      const init = { bubbles: true, cancelable: true, button: 0, clientX, clientY };
      root.dispatchEvent(new MouseEvent("mousedown", init));
      root.dispatchEvent(new MouseEvent("click", init));
    };

    clickAt(box.left + 2, box.top + box.height / 2);
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));

    const dayBox = segmentEl(view.container, "day").getBoundingClientRect();
    clickAt(dayBox.left + dayBox.width / 2, box.top + 1);
    expect(document.activeElement).toBe(segmentEl(view.container, "day"));

    clickAt(box.right - 2, box.top + box.height / 2);
    expect(document.activeElement).toBe(segmentEl(view.container, "year"));
  });

  test("a digit that can't start a longer number moves on at once", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("4");

    expect(document.activeElement).toBe(segmentEl(view.container, "day"));
    expect(segmentEl(view.container, "month").value).toBe("04");
    expect(groupEl(view.container).getAttribute("data-state")).toBe("partial");
  });

  test("a separator moves to the next segment", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("1/");

    expect(document.activeElement).toBe(segmentEl(view.container, "day"));
    expect(segmentEl(view.container, "month").value).toBe("01");
  });

  test("typing with separators over a filled date keeps every segment", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("12/25/2027");

    expect(shownText(view.container)).toBe("12/25/2027");
    expect(lastChangeText(view.container)).toBe("2027-12-25:input-change");
  });

  test("ArrowUp and ArrowDown step a segment and wrap around", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-12-02", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("01/02/2026");

    await userEvent.keyboard("{ArrowDown}");
    expect(shownText(view.container)).toBe("12/02/2026");
    expect(lastChangeText(view.container)).toBe("2026-12-02:step-key");
  });

  test("PageUp and PageDown take bigger steps", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-01-02", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{PageUp}");
    expect(segmentEl(view.container, "month").value).toBe("04");

    await userEvent.click(segmentEl(view.container, "year"));
    await userEvent.keyboard("{PageDown}");
    expect(segmentEl(view.container, "year").value).toBe("2021");
  });

  test("Home and End go to a segment's first and last values", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-02-10", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "day"));
    await userEvent.keyboard("{End}");
    expect(segmentEl(view.container, "day").value).toBe("28");

    await userEvent.keyboard("{Home}");
    expect(segmentEl(view.container, "day").value).toBe("01");
  });

  test("ArrowLeft and ArrowRight move between segments", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(segmentEl(view.container, "day"));

    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));
  });

  test("Tab moves through the segments, then out", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });
    within(view.container).getByRole("button", { name: "Before" }).focus();

    await userEvent.tab();
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));
    await userEvent.tab();
    expect(document.activeElement).toBe(segmentEl(view.container, "day"));
    await userEvent.tab();
    expect(document.activeElement).toBe(segmentEl(view.container, "year"));
    await userEvent.tab();
    expect(document.activeElement).toBe(within(view.container).getByRole("button", { name: "Save" }));
  });

  test("Backspace empties a segment, then moves back, and Delete empties in place", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "day"));
    await userEvent.keyboard("{Backspace}");
    expect(segmentEl(view.container, "day").value).toBe("");
    expect(lastChangeText(view.container)).toBe("null:input-change");

    await userEvent.keyboard("{Backspace}");
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));

    await userEvent.keyboard("{Delete}");
    expect(segmentEl(view.container, "month").value).toBe("");
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));
  });

  test("a day past the end of a new month is moved back to its last day", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-01-31", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("02/28/2026");
  });

  test("pasting an ISO or locale date fills every segment", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });
    const month = segmentEl(view.container, "month");
    await userEvent.click(month);
    dispatchPaste(month, "2026-07-14");
    await nextTick();

    expect(shownText(view.container)).toBe("07/14/2026");
    expect(lastChangeText(view.container)).toBe("2026-07-14:paste");

    dispatchPaste(month, "12/25/2027");
    await nextTick();
    expect(shownText(view.container)).toBe("12/25/2027");
    expect(lastChangeText(view.container)).toBe("2027-12-25:paste");
  });

  test("a date with a time shows its hour, minute, second and 12h/24h period", async () => {
    const minute12 = render(DateInputPlayground, {
      props: {
        granularity: "minute",
        hourCycle: 12,
        defaultValue: "2026-11-02T09:05",
        locale: "en-US",
      },
    });
    expect(segmentEl(minute12.container, "hour").value).toBe("09");
    expect(segmentEl(minute12.container, "minute").value).toBe("05");
    expect(segmentEl(minute12.container, "dayPeriod").value).toBe("AM");

    await userEvent.click(segmentEl(minute12.container, "hour"));
    await userEvent.keyboard("2:45p");
    expect(segmentEl(minute12.container, "hour").value).toBe("02");
    expect(segmentEl(minute12.container, "minute").value).toBe("45");
    expect(segmentEl(minute12.container, "dayPeriod").value).toBe("PM");
    expect(lastChangeText(minute12.container)).toBe("2026-11-02T14:45:input-change");
    minute12.unmount();

    const second24 = render(DateInputPlayground, {
      props: {
        granularity: "second",
        hourCycle: 24,
        defaultValue: "2026-11-02T14:05:39",
        locale: "en-US",
      },
    });
    expect(segmentEl(second24.container, "hour").value).toBe("14");
    expect(segmentEl(second24.container, "minute").value).toBe("05");
    expect(segmentEl(second24.container, "second").value).toBe("39");
    expect(second24.container.querySelector('[data-type="dayPeriod"]')).toBeNull();
    second24.unmount();

    const hourOnly = render(DateInputPlayground, {
      props: {
        granularity: "hour",
        hourCycle: 12,
        defaultValue: "2026-11-02T14:30",
        locale: "en-US",
      },
    });
    expect(segmentEl(hourOnly.container, "hour").value).toBe("02");
    expect(segmentEl(hourOnly.container, "dayPeriod").value).toBe("PM");
    expect(hourOnly.container.querySelector('[data-type="minute"]')).toBeNull();
    await userEvent.click(segmentEl(hourOnly.container, "hour"));
    await userEvent.keyboard("{ArrowUp}");
    expect(lastChangeText(hourOnly.container)).toBe("2026-11-02T15:00:step-key");
  });

  test("a controller sets and clears the date, and a canceled change keeps the date", async () => {
    const controller = createDateInputController();
    const view = render(DateInputPlayground, { props: { controller, locale: "en-US" } });
    await userEvent.click(within(view.container).getByRole("button", { name: "Set date" }));
    expect(shownText(view.container)).toBe("12/25/2026");
    expect(controller.getValue()).toBe("2026-12-25");
    expect(lastChangeText(view.container)).toBe("2026-12-25:imperative");

    await userEvent.click(within(view.container).getByRole("button", { name: "Clear date" }));
    expect(segmentEl(view.container, "month").value).toBe("");
    expect(controller.getValue()).toBeNull();
    view.unmount();

    const canceledController = createDateInputController();
    const canceled = render(DateInputPlayground, {
      props: { controller: canceledController, cancelValue: "2026-12-25", locale: "en-US" },
    });
    await userEvent.click(within(canceled.container).getByRole("button", { name: "Set date" }));
    expect(segmentEl(canceled.container, "month").value).toBe("");
    expect(canceledController.getValue()).toBeNull();
  });

  test("supports custom slot rendering with JokiDateInputSegment", () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US", customSlot: true },
    });
    expect(view.container.querySelectorAll(".custom-seg")).toHaveLength(5);
    expect(shownText(view.container)).toBe("11/02/2026");
  });
});

describe("JokiDateInput form, validation, JokiField, and states", () => {
  test("the form submits the ISO date under its name and resetting brings back defaultValue", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["start", "2026-11-02"]]));

    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("12/02/2026");

    await userEvent.click(within(view.container).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(shownText(view.container)).toBe("11/02/2026"));
  });

  test("Enter submits the form with what was typed", async () => {
    const view = render(DateInputPlayground, {
      props: {
        granularity: "minute",
        hourCycle: 12,
        defaultValue: "2026-11-02T09:30",
        locale: "en-US",
      },
    });
    await userEvent.click(segmentEl(view.container, "minute"));
    await userEvent.keyboard("4{Enter}");
    await waitFor(() =>
      expect(submittedText(view.container)).toBe(JSON.stringify([["start", "2026-11-02T09:04"]])),
    );
    view.unmount();

    const controlled = render(DateInputPlayground, {
      props: {
        controlled: true,
        initialValue: "2026-11-02T09:30",
        granularity: "minute",
        hourCycle: 12,
        locale: "en-US",
        withSubmitButton: false,
      },
    });
    await userEvent.click(segmentEl(controlled.container, "minute"));
    await userEvent.keyboard("4{Enter}");
    await waitFor(() =>
      expect(submittedText(controlled.container)).toBe(
        JSON.stringify([["start", "2026-11-02T09:04"]]),
      ),
    );
  });

  test("Enter submits a form with no submit button, in a segment or the form's one text field", async () => {
    const view = render(DateInputPlayground, {
      props: {
        defaultValue: "2026-11-02",
        locale: "en-US",
        withSubmitButton: false,
        withExtraTextField: true,
      },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(submittedText(view.container)).toContain('["start","2026-11-02"]'));

    const note = within(view.container).getByRole<HTMLInputElement>("textbox", { name: "Note" });
    await userEvent.click(note);
    await userEvent.keyboard("Soon{Enter}");
    await waitFor(() => expect(submittedText(view.container)).toContain('["note","Soon"]'));
  });

  test("a partly filled date can't be submitted and focuses the first segment", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("11");
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));

    expect(submittedText(view.container)).toBe("");
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));
    await waitFor(() =>
      expect(view.container.querySelector('[data-testid="field-error"]')?.textContent?.trim()).toBe(
        "Enter a valid date.",
      ),
    );
  });

  test("a required empty date can't be submitted", async () => {
    const view = render(DateInputPlayground, { props: { required: true, locale: "en-US" } });
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe("");
  });

  test("a date after max or before min is invalid", async () => {
    const view = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", min: "2026-11-01", max: "2026-11-30", locale: "en-US" },
    });
    expect(segmentEl(view.container, "month").getAttribute("aria-invalid")).toBeNull();
    expect(groupEl(view.container).hasAttribute("data-invalid")).toBe(false);

    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{ArrowUp}");
    expect(segmentEl(view.container, "month").getAttribute("aria-invalid")).toBe("true");
    expect(groupEl(view.container).getAttribute("data-invalid")).toBe("");

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(segmentEl(view.container, "month").getAttribute("aria-invalid")).toBe("true");
    expect(groupEl(view.container).getAttribute("data-invalid")).toBe("");
  });

  test("an unavailable date is invalid", async () => {
    const view = render(DateInputPlayground, {
      props: {
        defaultValue: "2026-11-02",
        unavailable: { weekday: [0, 6] },
        locale: "en-US",
      },
    });
    expect(groupEl(view.container).hasAttribute("data-invalid")).toBe(false);

    await userEvent.click(segmentEl(view.container, "day"));
    await userEvent.keyboard("{ArrowDown}");
    expect(groupEl(view.container).getAttribute("data-invalid")).toBe("");
    expect(segmentEl(view.container, "day").getAttribute("aria-invalid")).toBe("true");
  });

  test("the field's label focuses the first segment and inherits field name and disabled", async () => {
    const view = render(DateInputPlayground, {
      props: { name: undefined, fieldName: "birth", defaultValue: "2026-11-02", locale: "en-US" },
    });
    await userEvent.click(within(view.container).getByText("Start date"));
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));

    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["birth", "2026-11-02"]]));
    view.unmount();

    const disabledByField = render(DateInputPlayground, {
      props: { fieldDisabled: true, locale: "en-US" },
    });
    expect(segmentEl(disabledByField.container, "month").disabled).toBe(true);
    expect(groupEl(disabledByField.container).getAttribute("data-disabled")).toBe("");
    disabledByField.unmount();

    const disabledByFieldset = render(DateInputPlayground, {
      props: { fieldsetDisabled: true, locale: "en-US" },
    });
    await waitFor(() =>
      expect(groupEl(disabledByFieldset.container).getAttribute("data-disabled")).toBe(""),
    );
    expect(segmentEl(disabledByFieldset.container, "month").disabled).toBe(true);
  });

  test("a read-only date takes focus but doesn't change, and a disabled date can't be focused", async () => {
    const ro = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", readonly: true, locale: "en-US" },
    });
    await userEvent.click(segmentEl(ro.container, "month"));
    expect(document.activeElement).toBe(segmentEl(ro.container, "month"));
    await userEvent.keyboard("{ArrowUp}4");
    expect(shownText(ro.container)).toBe("11/02/2026");
    ro.unmount();

    const dis = render(DateInputPlayground, { props: { disabled: true, locale: "en-US" } });
    expect(segmentEl(dis.container, "month").disabled).toBe(true);
    expect(groupEl(dis.container).getAttribute("data-disabled")).toBe("");
  });

  test("digits committed through an input method (including full-width) fill the segment", async () => {
    const view = render(DateInputPlayground, { props: { locale: "en-US" } });

    const commitComposition = (el: HTMLInputElement, text: string) => {
      el.focus();
      el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
      el.value = text;
      el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: text }));
    };

    commitComposition(segmentEl(view.container, "month"), "11");
    commitComposition(segmentEl(view.container, "day"), "4");
    commitComposition(segmentEl(view.container, "year"), "２０２６");
    await nextTick();

    expect(shownText(view.container)).toBe("11/04/2026");
    expect(lastChangeText(view.container)).toBe("2026-11-04:input-change");
  });
});

describe("JokiDateInput RTL, accessibility, and WAI-ARIA pattern", () => {
  test("RTL: ArrowLeft moves to the next segment and typing still fills segments in order", async () => {
    const view = render(DateInputPlayground, {
      props: { dir: "rtl", defaultValue: "2026-11-02", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "month"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(segmentEl(view.container, "day"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(segmentEl(view.container, "month"));
    view.unmount();

    const typing = render(DateInputPlayground, { props: { dir: "rtl", locale: "en-US" } });
    await userEvent.click(segmentEl(typing.container, "month"));
    await userEvent.keyboard("11042026");
    expect(segmentEl(typing.container, "year").value).toBe("2026");
  });

  test("each segment says its unit, value and range, and an empty segment reads as empty", () => {
    const filled = render(DateInputPlayground, {
      props: { defaultValue: "2026-11-02", locale: "en-US" },
    });
    const day = segmentEl(filled.container, "day");
    expect(accessibleName(day).toLowerCase()).toBe("day");
    expect(day.getAttribute("aria-valuenow")).toBe("2");
    expect(day.getAttribute("aria-valuetext")).toBe("02");
    expect(day.getAttribute("aria-valuemin")).toBe("1");
    expect(day.getAttribute("aria-valuemax")).toBe("30");
    expect(danglingReferences(filled.container)).toEqual([]);
    filled.unmount();

    const empty = render(DateInputPlayground, { props: { locale: "en-US" } });
    const month = segmentEl(empty.container, "month");
    expect(month.getAttribute("aria-valuetext")).toBe("Empty");
    expect(month.getAttribute("aria-valuenow")).toBeNull();
    expect(month.getAttribute("data-state")).toBe("empty");
    expect(danglingReferences(empty.container)).toEqual([]);
  });

  test("passes the spinbutton WAI-ARIA pattern in both LTR and RTL across states", async () => {
    for (const props of [
      { defaultValue: "2026-11-02", locale: "en-US" },
      { defaultValue: "2026-11-02T09:30", granularity: "minute" as const, locale: "en-US" },
      { defaultValue: "2026-11-02T09:00", granularity: "hour" as const, locale: "en-US" },
      { defaultValue: "2026-12-02", max: "2026-11-30", locale: "en-US" },
      { defaultValue: "2026-11-02", readonly: true, locale: "en-US" },
      { defaultValue: "2026-11-02", disabled: true, locale: "en-US" },
    ]) {
      await checkPatternInBothDirections("spinbutton", async (container) => {
        render(DateInputPlayground, { container, props });
        const root = groupEl(container);
        if (props.disabled) expect(tabStops(root)).toEqual([]);
        return root;
      });
    }

    await checkPatternInBothDirections("spinbutton", async (container) => {
      render(DateInputPlayground, { container, props: { locale: "en-US" } });
      await userEvent.click(segmentEl(container, "month"));
      await userEvent.keyboard("1115");
      expect(groupEl(container).getAttribute("data-state")).toBe("partial");
      expect(danglingReferences(container)).toEqual([]);
      return groupEl(container);
    });
  });

  test("JokiDateInputSegment throws a clear family error when used outside JokiDateInput", () => {
    expect(() =>
      render(JokiDateInputSegment, {
        props: {
          segment: {
            key: "month",
            type: "month",
            text: "",
            value: null,
            min: 1,
            max: 12,
            empty: true,
            editable: true,
            label: "month",
          },
        },
      }),
    ).toThrow("<JokiDateInputSegment> must be used inside <JokiDateInput>");
  });
});

describe("JokiDateInput SSR and hydration", () => {
  test("a date hydrates without mismatches and takes typing", async () => {
    const props = { defaultValue: "2026-11-02", locale: "en-US" };
    const html = await renderToHtml("./fixtures/DateInputSsr.vue", props);
    expect(html).toContain('role="group"');
    expect(html).toContain('role="spinbutton"');
    expect(html).toContain('value="2026-11-02"');

    const { container } = await hydrate(DateInputSsr, { html, props });
    expect(shownText(container)).toBe("11/02/2026");

    await userEvent.click(segmentEl(container, "month"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(container)).toBe("12/02/2026");
  });

  test("adopts digits typed before hydration without losing user input", async () => {
    const props = { defaultValue: null, locale: "en-US" };
    const html = await renderToHtml("./fixtures/DateInputSsr.vue", props);

    const { container } = await hydrate(DateInputSsr, {
      html,
      props,
      beforeHydrate(host) {
        host.querySelector<HTMLInputElement>('[data-type="month"]')!.value = "11";
        host.querySelector<HTMLInputElement>('[data-type="day"]')!.value = "04";
        host.querySelector<HTMLInputElement>('[data-type="year"]')!.value = "2026";
      },
    });

    expect(shownText(container)).toBe("11/04/2026");
    expect(groupEl(container).getAttribute("data-state")).toBe("filled");
    expect(container.querySelector('[data-testid="ssr-last-change"]')?.textContent).toBe(
      "2026-11-04:input-change",
    );
  });

  test("hydrates in another page language and preserves partial pre-hydration edits", async () => {
    const props = { defaultValue: "2026-11-02", lang: "de-DE" };
    const html = await renderToHtml("./fixtures/DateInputSsr.vue", props);
    const { container } = await hydrate(DateInputSsr, { html, props });

    await waitFor(() => expect(shownText(container)).toBe("02.11.2026"));
    cleanup();

    const emptyProps = { defaultValue: null, lang: "de-DE" };
    const emptyHtml = await renderToHtml("./fixtures/DateInputSsr.vue", emptyProps);
    const partialView = await hydrate(DateInputSsr, {
      html: emptyHtml,
      props: emptyProps,
      beforeHydrate(host) {
        host.querySelector<HTMLInputElement>('[data-type="month"]')!.value = "11";
      },
    });
    expect(segmentEl(partialView.container, "month").value).toBe("11");
    expect(groupEl(partialView.container).getAttribute("data-state")).toBe("partial");
    cleanup();

    const timeProps = {
      defaultValue: "2026-11-02T14:30",
      granularity: "minute" as const,
      lang: "de-DE",
    };
    const timeHtml = await renderToHtml("./fixtures/DateInputSsr.vue", timeProps);
    const timeView = await hydrate(DateInputSsr, {
      html: timeHtml,
      props: timeProps,
      beforeHydrate(host) {
        host.querySelector<HTMLInputElement>('[data-type="hour"]')!.value = "03";
      },
    });
    await waitFor(() => expect(segmentEl(timeView.container, "hour").value).toBe("15"));
    expect(segmentEl(timeView.container, "minute").value).toBe("30");
    expect(timeView.container.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe(
      "2026-11-02T15:30",
    );
    cleanup();

    const bufferedView = await hydrate(DateInputSsr, {
      html: timeHtml,
      props: timeProps,
      beforeHydrate(host) {
        host.querySelector<HTMLInputElement>('[data-type="hour"]')!.value = "1";
      },
    });
    await waitFor(() => expect(segmentEl(bufferedView.container, "hour").value).toBe("13"));
    expect(
      bufferedView.container.querySelector<HTMLInputElement>('input[type="hidden"]')?.value,
    ).toBe("2026-11-02T13:30");
  });
});
