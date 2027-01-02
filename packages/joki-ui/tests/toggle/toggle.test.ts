import { hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { JokiToggle } from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import TogglePlayground from "./fixtures/TogglePlayground.vue";

const button = (name: string) => screen.getByRole("button", { name });
const group = () => screen.getByRole("group", { name: "Text alignment" });
const focused = (name: string) => waitFor(() => expect(document.activeElement).toBe(button(name)));

describe("JokiToggle (standalone)", () => {
  test("starts unpressed, toggles on click, keeps its name, and reflects data-state", async () => {
    const view = render(TogglePlayground, { props: { mode: "standalone" } });
    const bookmark = button("Bookmark");
    expect(bookmark.getAttribute("type")).toBe("button");
    expect(bookmark.getAttribute("aria-pressed")).toBe("false");
    expect(bookmark.getAttribute("data-state")).toBe("off");

    await userEvent.click(bookmark);
    expect(bookmark.getAttribute("aria-pressed")).toBe("true");
    expect(bookmark.getAttribute("data-state")).toBe("on");
    expect(view.emitted("pressedChange")).toEqual([[true]]);

    await userEvent.click(bookmark);
    expect(bookmark.getAttribute("aria-pressed")).toBe("false");
    expect(bookmark.getAttribute("data-state")).toBe("off");
    expect(view.emitted("pressedChange")).toEqual([[true], [false]]);
  });

  test("can start pressed via defaultPressed and supports cancelling controlled updates", async () => {
    const uncontrolled = render(TogglePlayground, {
      props: { mode: "standalone", standaloneControlled: false, defaultPressed: true },
    });
    expect(button("Bookmark").getAttribute("aria-pressed")).toBe("true");
    expect(button("Bookmark").getAttribute("data-state")).toBe("on");
    uncontrolled.unmount();

    const cancelled = render(TogglePlayground, {
      props: { mode: "standalone", standaloneCancel: true },
    });
    await userEvent.click(button("Bookmark"));
    expect(button("Bookmark").getAttribute("aria-pressed")).toBe("false");
    expect(cancelled.emitted("pressedChange")).toEqual([[true]]);
  });

  test("disabled removes standalone toggle from tab order unless focusableWhenDisabled is set", async () => {
    const disabledView = render(TogglePlayground, {
      props: { mode: "standalone", standaloneDisabled: true },
    });
    const bookmark = button("Bookmark");
    expect(bookmark.hasAttribute("disabled")).toBe(true);
    expect(bookmark.hasAttribute("aria-disabled")).toBe(false);
    expect(bookmark.getAttribute("data-disabled")).toBe("");
    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused("After");
    disabledView.unmount();

    render(TogglePlayground, {
      props: { mode: "standalone", standaloneDisabled: true, focusableWhenDisabled: true },
    });
    const focusable = button("Bookmark");
    expect(focusable.hasAttribute("disabled")).toBe(false);
    expect(focusable.getAttribute("aria-disabled")).toBe("true");
    expect(focusable.getAttribute("data-disabled")).toBe("");
    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused("Bookmark");
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    expect(focusable.getAttribute("aria-pressed")).toBe("false");
  });

  test("an enclosing disabled fieldset disables a standalone toggle", async () => {
    render(TogglePlayground, { props: { mode: "standalone", fieldsetDisabled: true } });
    await waitFor(() => expect(button("Bookmark").getAttribute("data-disabled")).toBe(""));
    await userEvent.click(button("Bookmark"), { force: true });
    expect(button("Bookmark").getAttribute("aria-pressed")).toBe("false");
  });

  test("a toggle rendered as a non-button element gets role=button and activates on Space and Enter", async () => {
    render(TogglePlayground, { props: { mode: "standalone", as: "div" } });
    const bookmark = button("Bookmark");
    expect(bookmark.tagName).toBe("DIV");
    expect(bookmark.getAttribute("role")).toBe("button");
    bookmark.focus();
    await userEvent.keyboard("{Enter}");
    expect(bookmark.getAttribute("aria-pressed")).toBe("true");
    await userEvent.keyboard(" ");
    expect(bookmark.getAttribute("aria-pressed")).toBe("false");
  });

  test("controlled-to-uncontrolled release resets standalone JokiToggle to defaultPressed", async () => {
    const pressed = shallowRef<boolean | undefined>(true);
    render(
      withProps(JokiToggle, () => ({
        pressed: pressed.value,
        defaultPressed: false,
        "aria-label": "Pin",
      })),
    );
    const pin = button("Pin");
    expect(pin.getAttribute("aria-pressed")).toBe("true");

    pressed.value = undefined;
    await nextTick();
    expect(pin.getAttribute("aria-pressed")).toBe("false");

    await userEvent.click(pin);
    expect(pin.getAttribute("aria-pressed")).toBe("true");
  });

  test("passes the toggle button pattern check in both directions", async () => {
    await checkPatternInBothDirections("toggle", async (container) => {
      render(TogglePlayground, { container, props: { mode: "standalone" } });
    });
  });
});

describe("JokiToggleGroup", () => {
  test("single mode: default pressed, pressing another unpresses previous, pressing pressed unpresses when deselectable", async () => {
    const view = render(TogglePlayground, { props: { mode: "group" } });
    expect(group().getAttribute("data-orientation")).toBe("horizontal");
    expect(group().hasAttribute("aria-orientation")).toBe(false);
    expect(group().hasAttribute("tabindex")).toBe(false);

    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");

    await userEvent.click(button("Center"));
    expect(button("Center").getAttribute("aria-pressed")).toBe("true");
    expect(button("Left").getAttribute("aria-pressed")).toBe("false");
    expect(view.emitted("groupChange")).toEqual([[["center"]]]);

    await userEvent.click(button("Center"));
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");
    expect(view.emitted("groupChange")).toEqual([[["center"]], [[]]]);
  });

  test("single mode with deselectable=false refuses unpressing the active toggle", async () => {
    const view = render(TogglePlayground, { props: { mode: "group", deselectable: false } });
    await userEvent.click(button("Left"));
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(view.emitted("groupChange")).toBeUndefined();

    await userEvent.click(button("Right"));
    expect(button("Right").getAttribute("aria-pressed")).toBe("true");
    expect(button("Left").getAttribute("aria-pressed")).toBe("false");
  });

  test("controlled group changes can be cancelled by the owner", async () => {
    const view = render(TogglePlayground, { props: { mode: "group", groupCancel: true } });
    await userEvent.click(button("Right"));
    expect(button("Right").getAttribute("aria-pressed")).toBe("false");
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(view.emitted("groupChange")).toEqual([[["right"]]]);
  });

  test("single mode clamps multiple values to the first item and controlled-to-uncontrolled release resets to defaultValue", async () => {
    const clamped = render(TogglePlayground, { props: { mode: "group", multiple: false, initialGroup: ["left", "right"] } });
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");
    expect(button("Right").getAttribute("aria-pressed")).toBe("false");
    clamped.unmount();

    const controlled = shallowRef(true);
    render(
      withProps(TogglePlayground, () => ({
        mode: "group" as const,
        groupControlled: controlled.value,
        initialGroup: ["right"],
        defaultGroup: ["center"],
      })),
    );
    expect(button("Right").getAttribute("aria-pressed")).toBe("true");
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");

    controlled.value = false;
    await nextTick();
    expect(button("Center").getAttribute("aria-pressed")).toBe("true");
    expect(button("Right").getAttribute("aria-pressed")).toBe("false");

    await userEvent.click(button("Left"));
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");
  });

  test("multiple mode presses several toggles in document order and ignores deselectable=false", async () => {
    const view = render(TogglePlayground, {
      props: { mode: "group", multiple: true, deselectable: false, initialGroup: ["right"] },
    });
    await userEvent.click(button("Left"));
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(button("Right").getAttribute("aria-pressed")).toBe("true");
    expect(view.emitted("groupChange")).toEqual([[["left", "right"]]]);

    await userEvent.click(button("Left"));
    await userEvent.click(button("Right"));
    expect(button("Left").getAttribute("aria-pressed")).toBe("false");
    expect(button("Right").getAttribute("aria-pressed")).toBe("false");
    expect(view.emitted("groupChange")).toEqual([[["left", "right"]], [["right"]], [[]]]);
  });

  test("disabled toggle and disabled group stay focusable with aria-disabled and refuse presses", async () => {
    const itemDisabled = render(TogglePlayground, {
      props: { mode: "group", includeDisabledItem: true },
    });
    const strike = button("Strikethrough");
    expect(strike.getAttribute("aria-disabled")).toBe("true");
    expect(strike.hasAttribute("disabled")).toBe(false);
    await userEvent.click(strike, { force: true });
    expect(strike.getAttribute("aria-pressed")).toBe("false");
    expect(itemDisabled.emitted("groupChange")).toBeUndefined();
    itemDisabled.unmount();

    const groupDisabled = render(TogglePlayground, {
      props: { mode: "group", groupDisabled: true },
    });
    expect(group().getAttribute("data-disabled")).toBe("");
    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused("Left");
    await userEvent.keyboard("{ArrowRight}");
    await focused("Center");
    await userEvent.keyboard(" ");
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");
    expect(groupDisabled.emitted("groupChange")).toBeUndefined();
    groupDisabled.unmount();

    render(TogglePlayground, { props: { mode: "group", fieldsetDisabled: true } });
    await waitFor(() => expect(group().getAttribute("data-disabled")).toBe(""));
    await userEvent.click(button("Center"), { force: true });
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");
  });

  test("roving keyboard navigation: single tab stop, arrows move without pressing, Home/End, loop, modifiers, and Tab memory", async () => {
    render(TogglePlayground, { props: { mode: "group" } });
    expect(group().querySelectorAll('[tabindex="0"]').length).toBe(1);

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused("Left");

    await userEvent.keyboard("{ArrowRight}");
    await focused("Center");
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");
    expect(button("Left").getAttribute("aria-pressed")).toBe("true");

    await userEvent.keyboard("{ArrowDown}{ArrowUp}");
    await focused("Center");

    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await focused("Center");

    await userEvent.keyboard("{Tab}");
    await focused("After");
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await focused("Center");

    await userEvent.keyboard("{End}");
    await focused("Right");
    await userEvent.keyboard("{ArrowRight}");
    await focused("Left");
    await userEvent.keyboard("{ArrowLeft}");
    await focused("Right");
    await userEvent.keyboard("{Home}");
    await focused("Left");

    await userEvent.keyboard("{ArrowRight}{ArrowRight} ");
    await focused("Right");
    expect(button("Right").getAttribute("aria-pressed")).toBe("true");
    expect(button("Left").getAttribute("aria-pressed")).toBe("false");
  });

  test("loop=false stops at both ends and orientation=vertical uses ArrowDown/ArrowUp", async () => {
    const noLoop = render(TogglePlayground, { props: { mode: "group", loop: false } });
    button("Left").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await focused("Left");
    await userEvent.keyboard("{End}");
    await focused("Right");
    await userEvent.keyboard("{ArrowRight}");
    await focused("Right");
    noLoop.unmount();

    render(TogglePlayground, { props: { mode: "group", orientation: "vertical" } });
    expect(group().getAttribute("data-orientation")).toBe("vertical");
    expect(button("Left").getAttribute("data-orientation")).toBe("vertical");
    button("Left").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused("Left");
    await userEvent.keyboard("{ArrowDown}");
    await focused("Center");
    await userEvent.keyboard("{ArrowUp}");
    await focused("Left");
  });

  test.each([
    { label: "single deselectable", props: { mode: "group" as const } },
    { label: "single non-deselectable", props: { mode: "group" as const, deselectable: false } },
    { label: "multiple", props: { mode: "group" as const, multiple: true } },
    { label: "vertical", props: { mode: "group" as const, orientation: "vertical" as const } },
    { label: "with disabled item", props: { mode: "group" as const, includeDisabledItem: true } },
    { label: "disabled group", props: { mode: "group" as const, groupDisabled: true } },
  ])("$label toggle group passes the toggle-group pattern check in both directions", async ({ props }) => {
    await checkPatternInBothDirections("toggle-group", async (container) => {
      render(TogglePlayground, { container, props });
    });
  });
});

describe("JokiToggle and JokiToggleGroup on the server", () => {
  test("renders SSR HTML with aria-pressed, data-state, and one tab stop on the pressed toggle", async () => {
    const page = document.createElement("div");
    page.innerHTML = await renderToHtml("./fixtures/TogglePlayground.vue", {
      mode: "both",
      initialPressed: true,
      initialGroup: ["center"],
      orientation: "vertical",
    });

    const bookmark = [...page.querySelectorAll("button")].find((el) => el.textContent?.trim() === "Bookmark")!;
    expect(bookmark.getAttribute("type")).toBe("button");
    expect(bookmark.getAttribute("aria-pressed")).toBe("true");
    expect(bookmark.getAttribute("data-state")).toBe("on");

    const grp = page.querySelector('[role="group"]')!;
    expect(grp.getAttribute("data-orientation")).toBe("vertical");
    const toggles = [...grp.querySelectorAll<HTMLElement>("[aria-pressed]")];
    expect(
      toggles.map((el) => [
        el.textContent?.trim(),
        el.getAttribute("aria-pressed"),
        el.getAttribute("data-state"),
        el.getAttribute("tabindex"),
      ]),
    ).toEqual([
      ["Left", "false", "off", "-1"],
      ["Center", "true", "on", "0"],
      ["Right", "false", "off", "-1"],
    ]);

    const disabledFirst = document.createElement("div");
    disabledFirst.innerHTML = await renderToHtml("./fixtures/TogglePlayground.vue", {
      mode: "group",
      initialGroup: [],
      disableFirstItem: true,
    });
    const disabledFirstToggles = [...disabledFirst.querySelectorAll<HTMLElement>("[aria-pressed]")];
    expect(disabledFirstToggles.map((el) => [el.textContent?.trim(), el.getAttribute("tabindex")])).toEqual([
      ["Left", "-1"],
      ["Center", "0"],
      ["Right", "-1"],
    ]);
  });

  test("hydrates without mismatch and responds to clicks and roving arrows", async () => {
    const props = { mode: "both" as const, initialPressed: false, initialGroup: ["center"] };
    const html = await renderToHtml("./fixtures/TogglePlayground.vue", props);
    const { container } = await hydrate(TogglePlayground, { html, props });

    const bookmark = within(container).getByRole("button", { name: "Bookmark" });
    await userEvent.click(bookmark);
    expect(bookmark.getAttribute("aria-pressed")).toBe("true");

    const center = within(container).getByRole("button", { name: "Center" });
    center.focus();
    await userEvent.keyboard("{ArrowRight}");
    const right = within(container).getByRole("button", { name: "Right" });
    await waitFor(() => expect(document.activeElement).toBe(right));
    await userEvent.keyboard(" ");
    expect(right.getAttribute("aria-pressed")).toBe("true");
    expect(center.getAttribute("aria-pressed")).toBe("false");
  });
});
