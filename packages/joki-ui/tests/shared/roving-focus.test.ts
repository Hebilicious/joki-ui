import { afterEach, describe, expect, test } from "vite-plus/test";

import {
  createRovingFocus,
  moveIndex,
  rovingStep,
  tabStopIndex,
  type RovingOrientation,
} from "../../src/shared/roving-focus.js";

function group(labels: readonly string[], { dir = "ltr", disabled = [] as readonly string[] } = {}) {
  const container = document.createElement("div");
  container.dir = dir;
  for (const label of labels) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (disabled.includes(label)) button.setAttribute("aria-disabled", "true");
    container.append(button);
  }
  document.body.append(container);
  const items = () => [...container.querySelectorAll("button")];
  const item = (label: string) => items().find((button) => button.textContent === label)!;
  return { container, items, item };
}

function press(roving: ReturnType<typeof createRovingFocus>, key: string) {
  const event = new KeyboardEvent("keydown", { key, cancelable: true });
  const handled = roving.keydown(event, document.activeElement);
  return { handled, prevented: event.defaultPrevented };
}

const focusedLabel = () => document.activeElement?.textContent;

afterEach(() => {
  document.body.replaceChildren();
});

describe("rovingStep", () => {
  test("left to right, ArrowRight moves forward and ArrowLeft back", () => {
    expect(rovingStep("ArrowRight", "horizontal", false)).toBe(1);
    expect(rovingStep("ArrowLeft", "horizontal", false)).toBe(-1);
  });

  test("right to left, ArrowLeft moves forward and ArrowRight back", () => {
    expect(rovingStep("ArrowLeft", "horizontal", true)).toBe(1);
    expect(rovingStep("ArrowRight", "horizontal", true)).toBe(-1);
    expect(rovingStep("ArrowLeft", "both", true)).toBe(1);
    expect(rovingStep("ArrowRight", "both", true)).toBe(-1);
  });

  test("right to left leaves Up and Down alone", () => {
    expect(rovingStep("ArrowDown", "vertical", true)).toBe(1);
    expect(rovingStep("ArrowUp", "vertical", true)).toBe(-1);
  });

  test.each<[RovingOrientation, string]>([
    ["vertical", "ArrowLeft"],
    ["vertical", "ArrowRight"],
    ["horizontal", "ArrowUp"],
    ["horizontal", "ArrowDown"],
  ])("%s ignores %s", (orientation, key) => {
    expect(rovingStep(key, orientation, false)).toBeUndefined();
  });

  test("both orientations take every arrow", () => {
    expect(rovingStep("ArrowDown", "both", false)).toBe(1);
    expect(rovingStep("ArrowRight", "both", false)).toBe(1);
    expect(rovingStep("ArrowUp", "both", false)).toBe(-1);
    expect(rovingStep("ArrowLeft", "both", false)).toBe(-1);
  });

  test("Home and End go to the ends in every orientation", () => {
    for (const orientation of ["horizontal", "vertical", "both"] as const) {
      expect(rovingStep("Home", orientation, false)).toBe("first");
      expect(rovingStep("End", orientation, true)).toBe("last");
    }
  });
});

describe("moveIndex", () => {
  test("wraps past either end with loop", () => {
    expect(moveIndex(2, 1, 3, true)).toBe(0);
    expect(moveIndex(0, -1, 3, true)).toBe(2);
  });

  test("stops at either end without loop", () => {
    expect(moveIndex(2, 1, 3, false)).toBe(2);
    expect(moveIndex(0, -1, 3, false)).toBe(0);
  });

  test("from no item, forward lands on the first and back on the last", () => {
    expect(moveIndex(-1, 1, 3, false)).toBe(0);
    expect(moveIndex(-1, -1, 3, false)).toBe(2);
  });

  test("finds nothing among no items", () => {
    expect(moveIndex(-1, 1, 0, true)).toBe(-1);
    expect(moveIndex(-1, "last", 0, true)).toBe(-1);
  });
});

describe("tabStopIndex", () => {
  test("keeps the item focused last while it is enabled", () => {
    const items = [{ disabled: false }, { disabled: false, preferred: true }, { disabled: false }];
    expect(tabStopIndex(items, 2)).toBe(2);
  });

  test("falls back to the preferred enabled item, then the first enabled one", () => {
    const items = [{ disabled: false }, { disabled: true, preferred: true }, { disabled: false, preferred: true }];
    expect(tabStopIndex(items)).toBe(2);
    expect(tabStopIndex([{ disabled: true }, { disabled: false }], 0)).toBe(1);
    expect(tabStopIndex([{ disabled: true }])).toBe(-1);
  });
});

describe("createRovingFocus", () => {
  test("right to left, ArrowLeft moves focus forward and ArrowRight back", () => {
    const { items, item } = group(["One", "Two", "Three"], { dir: "rtl" });
    const roving = createRovingFocus({ items, orientation: () => "horizontal" });
    item("One").focus();

    expect(press(roving, "ArrowLeft")).toEqual({ handled: true, prevented: true });
    expect(focusedLabel()).toBe("Two");
    press(roving, "ArrowRight");
    expect(focusedLabel()).toBe("One");
  });

  test("left to right, ArrowLeft moves focus back", () => {
    const { items, item } = group(["One", "Two", "Three"]);
    const roving = createRovingFocus({ items, orientation: () => "horizontal" });
    item("Two").focus();

    press(roving, "ArrowLeft");
    expect(focusedLabel()).toBe("One");
  });

  test("skips disabled items in both directions", () => {
    const { items, item } = group(["One", "Two", "Three", "Four"], { disabled: ["Two", "Three"] });
    const roving = createRovingFocus({ items });
    item("One").focus();

    press(roving, "ArrowDown");
    expect(focusedLabel()).toBe("Four");
    press(roving, "ArrowUp");
    expect(focusedLabel()).toBe("One");
  });

  test("Home and End skip disabled items at the ends", () => {
    const { items, item } = group(["One", "Two", "Three", "Four"], { disabled: ["One", "Four"] });
    const roving = createRovingFocus({ items });
    item("Two").focus();

    press(roving, "End");
    expect(focusedLabel()).toBe("Three");
    press(roving, "Home");
    expect(focusedLabel()).toBe("Two");
  });

  test("skips items with a disabled attribute", () => {
    const { items, item } = group(["One", "Two", "Three"]);
    item("Two").setAttribute("disabled", "");
    const roving = createRovingFocus({ items });
    item("One").focus();

    press(roving, "ArrowDown");
    expect(focusedLabel()).toBe("Three");
  });

  test("wraps with loop and stops at the end without it", () => {
    const { items, item } = group(["One", "Two"]);
    const looping = createRovingFocus({ items, loop: () => true });
    const stopping = createRovingFocus({ items });

    item("Two").focus();
    press(stopping, "ArrowDown");
    expect(focusedLabel()).toBe("Two");
    press(looping, "ArrowDown");
    expect(focusedLabel()).toBe("One");
  });

  test("leaves keys along the other axis to the page", () => {
    const { items, item } = group(["One", "Two"]);
    const roving = createRovingFocus({ items });
    item("One").focus();

    expect(press(roving, "ArrowRight")).toEqual({ handled: false, prevented: false });
    expect(focusedLabel()).toBe("One");
  });

  test("from the group's container, forward focuses the first enabled item and back the last", () => {
    const { container, items } = group(["One", "Two", "Three"], { disabled: ["One"] });
    container.tabIndex = -1;
    const roving = createRovingFocus({ items });

    container.focus();
    press(roving, "ArrowDown");
    expect(focusedLabel()).toBe("Two");
    container.focus();
    press(roving, "ArrowUp");
    expect(focusedLabel()).toBe("Three");
  });
});
