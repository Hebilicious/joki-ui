import { cleanup, hydrate, render, renderToHtml, waitFor, within } from "@joki-ui/vapor-testing";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { nextTick } from "vue";
import { JokiTimeInputSegment, createTimeInputController } from "../../src/index.ts";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { accessibleName, danglingReferences, tabStops } from "../shared/support/pattern-dom.ts";
import TimeInputPlayground from "./fixtures/TimeInputPlayground.vue";
import TimeInputSsr from "./fixtures/TimeInputSsr.vue";

afterEach(() => {
  cleanup();
});

function groupEl(container: ParentNode): HTMLElement {
  return container.querySelector<HTMLElement>('[data-testid="time-root"], [data-testid="ssr-root"]')!;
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

describe("JokiTimeInput core behavior", () => {
  test("a time takes hours, minutes and AM or PM and reports the ISO value once", async () => {
    const view = render(TimeInputPlayground, { props: { locale: "en-US" } });
    expect(groupEl(view.container).getAttribute("data-state")).toBe("empty");

    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("230p");

    expect(shownText(view.container)).toBe("02:30 PM");
    expect(groupEl(view.container).getAttribute("data-state")).toBe("filled");
    expect(changesText(view.container)).toBe("14:30:input-change");
  });

  test("a 24-hour clock has no AM or PM", async () => {
    const view = render(TimeInputPlayground, {
      props: { hourCycle: 24, defaultValue: "14:30", locale: "en-US" },
    });
    expect(shownText(view.container)).toBe("14:30");
    expect(within(groupEl(view.container)).getAllByRole("spinbutton")).toHaveLength(2);
    expect(view.container.querySelector('[data-type="dayPeriod"]')).toBeNull();

    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("{End}");
    expect(shownText(view.container)).toBe("23:30");
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("00:30");
    expect(lastChangeText(view.container)).toBe("00:30:step-key");
  });

  test("locales control the default clock and segment order", () => {
    const de = render(TimeInputPlayground, {
      props: { defaultValue: "14:30", locale: "de-DE" },
    });
    expect(shownText(de.container)).toBe("14:30");
    expect(de.container.querySelector('[data-type="dayPeriod"]')).toBeNull();
    de.unmount();

    const ko = render(TimeInputPlayground, {
      props: { defaultValue: "14:30", locale: "ko-KR", hourCycle: 12 },
    });
    const order = within(groupEl(ko.container))
      .getAllByRole("spinbutton")
      .map((el) => el.getAttribute("data-type"));
    expect(order).toEqual(["dayPeriod", "hour", "minute"]);
  });

  test("granularity supports hour, minute, and second", async () => {
    const hourOnly = render(TimeInputPlayground, {
      props: { granularity: "hour", hourCycle: 12, defaultValue: "14:30", locale: "en-US" },
    });
    expect(segmentEl(hourOnly.container, "hour").value).toBe("02");
    expect(segmentEl(hourOnly.container, "dayPeriod").value).toBe("PM");
    expect(hourOnly.container.querySelector('[data-type="minute"]')).toBeNull();
    await userEvent.click(segmentEl(hourOnly.container, "hour"));
    await userEvent.keyboard("{ArrowUp}");
    expect(lastChangeText(hourOnly.container)).toBe("15:00:step-key");
    hourOnly.unmount();

    const withSeconds = render(TimeInputPlayground, {
      props: { granularity: "second", hourCycle: 24, defaultValue: "14:05:39", locale: "en-US" },
    });
    expect(shownText(withSeconds.container)).toBe("14:05:39");
    await userEvent.click(segmentEl(withSeconds.container, "second"));
    await userEvent.keyboard("{PageUp}");
    expect(shownText(withSeconds.container)).toBe("14:05:54");
    expect(lastChangeText(withSeconds.container)).toBe("14:05:54:step-key");
  });

  test("typing with separators over a filled time keeps every segment and handles noon/midnight", async () => {
    const view = render(TimeInputPlayground, {
      props: { defaultValue: "09:15", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("12:05 a");
    expect(shownText(view.container)).toBe("12:05 AM");
    expect(lastChangeText(view.container)).toBe("00:05:input-change");

    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("12:05 p");
    expect(shownText(view.container)).toBe("12:05 PM");
    expect(lastChangeText(view.container)).toBe("12:05:input-change");
  });

  test("ArrowUp/Down wrap, PageUp/Down take bigger steps, and Home/End jump to bounds", async () => {
    const view = render(TimeInputPlayground, {
      props: { defaultValue: "11:45", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("12:45 AM");
    expect(lastChangeText(view.container)).toBe("00:45:step-key");

    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("01:45 AM");

    await userEvent.keyboard("{PageUp}");
    expect(segmentEl(view.container, "hour").value).toBe("04");

    await userEvent.click(segmentEl(view.container, "minute"));
    await userEvent.keyboard("{PageUp}");
    expect(segmentEl(view.container, "minute").value).toBe("00");
    await userEvent.keyboard("{End}");
    expect(segmentEl(view.container, "minute").value).toBe("59");
    await userEvent.keyboard("{Home}");
    expect(segmentEl(view.container, "minute").value).toBe("00");

    await userEvent.click(segmentEl(view.container, "dayPeriod"));
    await userEvent.keyboard("{ArrowUp}");
    expect(segmentEl(view.container, "dayPeriod").value).toBe("PM");
    expect(lastChangeText(view.container)).toBe("16:00:step-key");
  });

  test("ArrowLeft/ArrowRight move between segments and Tab moves through then out", async () => {
    const view = render(TimeInputPlayground, {
      props: { defaultValue: "09:30", locale: "en-US" },
    });
    within(view.container).getByRole("button", { name: "Before" }).focus();

    await userEvent.tab();
    expect(document.activeElement).toBe(segmentEl(view.container, "hour"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(segmentEl(view.container, "minute"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(segmentEl(view.container, "dayPeriod"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(segmentEl(view.container, "minute"));

    await userEvent.tab();
    expect(document.activeElement).toBe(segmentEl(view.container, "dayPeriod"));
    await userEvent.tab();
    expect(document.activeElement).toBe(within(view.container).getByRole("button", { name: "Save" }));
  });

  test("pasting an ISO time or date-time fills every segment", async () => {
    const view = render(TimeInputPlayground, { props: { locale: "en-US" } });
    const hour = segmentEl(view.container, "hour");
    await userEvent.click(hour);
    dispatchPaste(hour, "14:30");
    await nextTick();
    expect(shownText(view.container)).toBe("02:30 PM");
    expect(lastChangeText(view.container)).toBe("14:30:paste");

    dispatchPaste(hour, "2026-11-02T08:05:42");
    await nextTick();
    expect(shownText(view.container)).toBe("08:05 AM");
    expect(lastChangeText(view.container)).toBe("08:05:paste");
  });

  test("a controller sets and clears the time, rejects invalid times, and respects cancel", async () => {
    const controller = createTimeInputController();
    const view = render(TimeInputPlayground, { props: { controller, locale: "en-US" } });

    expect(controller.setValue("25:99")).toBe(false);
    expect(controller.getValue()).toBeNull();

    await userEvent.click(within(view.container).getByRole("button", { name: "Set time" }));
    expect(shownText(view.container)).toBe("02:30 PM");
    expect(controller.getValue()).toBe("14:30");
    expect(lastChangeText(view.container)).toBe("14:30:imperative");

    await userEvent.click(within(view.container).getByRole("button", { name: "Clear time" }));
    expect(segmentEl(view.container, "hour").value).toBe("");
    expect(controller.getValue()).toBeNull();
    view.unmount();

    const canceledController = createTimeInputController();
    const canceled = render(TimeInputPlayground, {
      props: { controller: canceledController, cancelValue: "14:30", locale: "en-US" },
    });
    await userEvent.click(within(canceled.container).getByRole("button", { name: "Set time" }));
    expect(segmentEl(canceled.container, "hour").value).toBe("");
    expect(canceledController.getValue()).toBeNull();
  });

  test("supports custom slot rendering with JokiTimeInputSegment", () => {
    const view = render(TimeInputPlayground, {
      props: { defaultValue: "14:30", locale: "en-US", customSlot: true },
    });
    expect(view.container.querySelectorAll(".custom-seg")).toHaveLength(5);
    expect(shownText(view.container)).toBe("02:30 PM");
  });
});

describe("JokiTimeInput form, validation, JokiField, and states", () => {
  test("the form submits the ISO time under its name and resetting brings back defaultValue", async () => {
    const view = render(TimeInputPlayground, {
      props: { defaultValue: "09:30", locale: "en-US" },
    });
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["time", "09:30"]]));

    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(view.container)).toBe("10:30 AM");

    await userEvent.click(within(view.container).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(shownText(view.container)).toBe("09:30 AM"));
  });

  test("Enter submits the form with what was typed", async () => {
    const view = render(TimeInputPlayground, {
      props: { defaultValue: "09:30", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "minute"));
    await userEvent.keyboard("4{Enter}");
    await waitFor(() =>
      expect(submittedText(view.container)).toBe(JSON.stringify([["time", "09:04"]])),
    );
  });

  test("a partly filled time can't be submitted and focuses the first segment", async () => {
    const view = render(TimeInputPlayground, { props: { locale: "en-US" } });
    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("09");
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));

    expect(submittedText(view.container)).toBe("");
    expect(document.activeElement).toBe(segmentEl(view.container, "hour"));
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-testid="field-error"]')?.textContent?.trim(),
      ).toBeTruthy(),
    );
  });

  test("a required empty time can't be submitted", async () => {
    const view = render(TimeInputPlayground, { props: { required: true, locale: "en-US" } });
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe("");
  });

  test("a time before min or after max is invalid and blocks form submission", async () => {
    const view = render(TimeInputPlayground, {
      props: {
        defaultValue: "09:00",
        min: "09:00",
        max: "17:30",
        hourCycle: 24,
        locale: "en-US",
      },
    });
    expect(segmentEl(view.container, "hour").getAttribute("aria-invalid")).toBeNull();
    expect(groupEl(view.container).hasAttribute("data-invalid")).toBe(false);

    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("{ArrowDown}");
    expect(shownText(view.container)).toBe("08:00");
    expect(segmentEl(view.container, "hour").getAttribute("aria-invalid")).toBe("true");
    expect(groupEl(view.container).getAttribute("data-invalid")).toBe("");
    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe("");

    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("17:31");
    expect(groupEl(view.container).getAttribute("data-invalid")).toBe("");
    expect(segmentEl(view.container, "minute").getAttribute("aria-invalid")).toBe("true");

    await userEvent.click(segmentEl(view.container, "minute"));
    await userEvent.keyboard("{ArrowDown}");
    expect(shownText(view.container)).toBe("17:30");
    expect(groupEl(view.container).hasAttribute("data-invalid")).toBe(false);
  });

  test("the field's label focuses the first segment and inherits field name and disabled", async () => {
    const view = render(TimeInputPlayground, {
      props: { fieldName: "alarm", defaultValue: "07:15", locale: "en-US" },
    });
    await userEvent.click(within(view.container).getByText("Start time"));
    expect(document.activeElement).toBe(segmentEl(view.container, "hour"));

    await userEvent.click(within(view.container).getByRole("button", { name: "Save" }));
    expect(submittedText(view.container)).toBe(JSON.stringify([["alarm", "07:15"]]));
    view.unmount();

    const disabledByField = render(TimeInputPlayground, {
      props: { fieldDisabled: true, locale: "en-US" },
    });
    expect(segmentEl(disabledByField.container, "hour").disabled).toBe(true);
    expect(groupEl(disabledByField.container).getAttribute("data-disabled")).toBe("");
    disabledByField.unmount();

    const disabledByFieldset = render(TimeInputPlayground, {
      props: { fieldsetDisabled: true, locale: "en-US" },
    });
    await waitFor(() =>
      expect(groupEl(disabledByFieldset.container).getAttribute("data-disabled")).toBe(""),
    );
    expect(segmentEl(disabledByFieldset.container, "hour").disabled).toBe(true);
  });
});

describe("JokiTimeInput RTL, accessibility, and WAI-ARIA pattern", () => {
  test("RTL: ArrowLeft moves to the next segment and typing still fills segments in order", async () => {
    const view = render(TimeInputPlayground, {
      props: { dir: "rtl", defaultValue: "09:30", locale: "en-US" },
    });
    await userEvent.click(segmentEl(view.container, "hour"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(segmentEl(view.container, "minute"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(segmentEl(view.container, "hour"));
    view.unmount();

    const typing = render(TimeInputPlayground, { props: { dir: "rtl", locale: "en-US" } });
    await userEvent.click(segmentEl(typing.container, "hour"));
    await userEvent.keyboard("230p");
    expect(shownText(typing.container)).toBe("02:30 PM");
    expect(lastChangeText(typing.container)).toBe("14:30:input-change");
  });

  test("each segment says its unit, value and range, and an empty segment reads as empty", () => {
    const filled = render(TimeInputPlayground, {
      props: { defaultValue: "14:05", locale: "en-US" },
    });
    const hour = segmentEl(filled.container, "hour");
    expect(accessibleName(hour).toLowerCase()).toBe("hour");
    expect(hour.getAttribute("aria-valuenow")).toBe("2");
    expect(hour.getAttribute("aria-valuetext")).toBe("02");
    expect(hour.getAttribute("aria-valuemin")).toBe("1");
    expect(hour.getAttribute("aria-valuemax")).toBe("12");

    const period = segmentEl(filled.container, "dayPeriod");
    expect(period.getAttribute("aria-valuenow")).toBe("1");
    expect(period.getAttribute("aria-valuetext")).toBe("PM");
    expect(period.getAttribute("aria-valuemin")).toBe("0");
    expect(period.getAttribute("aria-valuemax")).toBe("1");
    expect(danglingReferences(filled.container)).toEqual([]);
    filled.unmount();

    const empty = render(TimeInputPlayground, { props: { locale: "en-US" } });
    const emptyHour = segmentEl(empty.container, "hour");
    expect(emptyHour.getAttribute("aria-valuetext")).toBe("Empty");
    expect(emptyHour.getAttribute("aria-valuenow")).toBeNull();
    expect(emptyHour.getAttribute("data-state")).toBe("empty");
    expect(danglingReferences(empty.container)).toEqual([]);
  });

  test("passes the spinbutton WAI-ARIA pattern in both LTR and RTL across states", async () => {
    for (const props of [
      { defaultValue: "14:30", locale: "en-US" },
      { defaultValue: "14:30", hourCycle: 24 as const, locale: "en-US" },
      { defaultValue: "14:30:15", granularity: "second" as const, locale: "en-US" },
      { defaultValue: "14:00", granularity: "hour" as const, hourCycle: 24 as const, locale: "en-US" },
      { defaultValue: "18:00", max: "17:30", locale: "en-US" },
      { defaultValue: "09:30", readonly: true, locale: "en-US" },
      { defaultValue: "09:30", disabled: true, locale: "en-US" },
    ]) {
      await checkPatternInBothDirections("spinbutton", async (container) => {
        render(TimeInputPlayground, { container, props });
        const root = groupEl(container);
        if (props.disabled) expect(tabStops(root)).toEqual([]);
        return root;
      });
    }

    await checkPatternInBothDirections("spinbutton", async (container) => {
      render(TimeInputPlayground, { container, props: { locale: "en-US" } });
      await userEvent.click(segmentEl(container, "hour"));
      await userEvent.keyboard("09");
      expect(groupEl(container).getAttribute("data-state")).toBe("partial");
      expect(danglingReferences(container)).toEqual([]);
      return groupEl(container);
    });
  });

  test("JokiTimeInputSegment throws a clear family error when used outside JokiTimeInput", () => {
    expect(() =>
      render(JokiTimeInputSegment, {
        props: {
          segment: {
            key: "hour",
            type: "hour",
            text: "",
            value: null,
            min: 1,
            max: 12,
            empty: true,
            editable: true,
            label: "hour",
          },
        },
      }),
    ).toThrow("<JokiTimeInputSegment> must be used inside <JokiTimeInput>");
  });
});

describe("JokiTimeInput SSR and hydration", () => {
  test("a time hydrates without mismatches and takes typing", async () => {
    const props = { defaultValue: "14:30", locale: "en-US" };
    const html = await renderToHtml("./fixtures/TimeInputSsr.vue", props);
    expect(html).toContain('role="group"');
    expect(html).toContain('role="spinbutton"');
    expect(html).toContain('value="14:30"');

    const { container } = await hydrate(TimeInputSsr, { html, props });
    expect(shownText(container)).toBe("02:30 PM");

    await userEvent.click(segmentEl(container, "hour"));
    await userEvent.keyboard("{ArrowUp}");
    expect(shownText(container)).toBe("03:30 PM");
  });

  test("adopts digits typed before hydration without losing user input", async () => {
    const props = { defaultValue: null, locale: "en-US" };
    const html = await renderToHtml("./fixtures/TimeInputSsr.vue", props);

    const { container } = await hydrate(TimeInputSsr, {
      html,
      props,
      beforeHydrate(host) {
        host.querySelector<HTMLInputElement>('[data-type="hour"]')!.value = "02";
        host.querySelector<HTMLInputElement>('[data-type="minute"]')!.value = "45";
        host.querySelector<HTMLInputElement>('[data-type="dayPeriod"]')!.value = "p";
      },
    });

    expect(shownText(container)).toBe("02:45 PM");
    expect(groupEl(container).getAttribute("data-state")).toBe("filled");
    expect(container.querySelector('[data-testid="ssr-last-change"]')?.textContent).toBe(
      "14:45:input-change",
    );
  });

  test("hydrates in a 24-hour page language and preserves pre-hydration edits", async () => {
    const props = { defaultValue: "14:30", lang: "de-DE" };
    const html = await renderToHtml("./fixtures/TimeInputSsr.vue", props);
    const { container } = await hydrate(TimeInputSsr, { html, props });

    await waitFor(() => expect(shownText(container)).toBe("14:30"));
    expect(container.querySelector('[data-type="dayPeriod"]')).toBeNull();
    cleanup();

    const editedView = await hydrate(TimeInputSsr, {
      html,
      props,
      beforeHydrate(host) {
        host.querySelector<HTMLInputElement>('[data-type="hour"]')!.value = "03";
      },
    });
    await waitFor(() => expect(segmentEl(editedView.container, "hour").value).toBe("15"));
    expect(segmentEl(editedView.container, "minute").value).toBe("30");
    expect(
      editedView.container.querySelector<HTMLInputElement>('input[type="hidden"]')?.value,
    ).toBe("15:30");
  });
});
