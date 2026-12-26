import { markup, render } from "@joki-ui/vapor-testing";
import { describe, expect, test } from "vite-plus/test";

import { checkPattern, checkPatternInBothDirections } from "./check-pattern.ts";
import InstallTabs from "../tabs/fixtures/InstallTabs.vue";
import FruitListbox, { type Fault } from "./fixtures/FruitListbox.vue";
import WindowSplitterFixture, { type SplitterFault } from "./fixtures/WindowSplitterFixture.vue";

const checkFruit = (faults: readonly Fault[] = []) =>
  checkPatternInBothDirections("listbox", async (container) => {
    render(FruitListbox, { container, props: { faults } });
  });

describe("checkPattern", () => {
  test("a listbox that follows the pattern passes, left to right and right to left", async () => {
    await checkFruit();
  });

  test("a listbox with no name and two tab stops fails, naming both problems", async () => {
    const failure = await checkFruit(["unnamed", "two-tab-stops"]).then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("checkPattern found 2 problems with the listbox pattern, left to right:");
    expect(failure).toContain("checkPattern found 2 problems with the listbox pattern, right to left:");
    expect(failure).toContain('div[role=listbox]: has no accessible name; give it aria-label or aria-labelledby');
    expect(failure).toContain('div[role=listbox]: has 2 tab stops (span[role=option] "Apple", span[role=option] "Banana")');
  });

  test("arrows that ignore the reading direction pass left to right and fail right to left", async () => {
    const failure = await checkFruit(["ignores-direction"]).then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).not.toContain("left to right");
    expect(failure).toContain("with the listbox pattern, right to left:");
    expect(failure).toContain('span[role=option] "Apple": ArrowLeft should move focus to the next option');
  });

  test("a key that removes the focused option fails, because focus fell to the body", async () => {
    const view = render(FruitListbox, { props: { faults: ["drops-focus-on-end"] } });
    await expect(checkPattern(view.container, "listbox")).rejects.toThrow(
      'span[role=option] "Apple": after End, focus fell to the body; a key never loses focus',
    );
  });

  test("an expected problem passes while it happens, and fails once it is gone", async () => {
    const unnamed = render(FruitListbox, { props: { faults: ["unnamed"] } });
    const expectedProblems = [{ issue: "JOKI-0", problem: /has no accessible name/ }] as const;
    await checkPattern(unnamed.container, "listbox", { expectedProblems });
    unnamed.unmount();
    const named = render(FruitListbox);
    await expect(checkPattern(named.container, "listbox", { expectedProblems })).rejects.toThrow(
      "expected /has no accessible name/ (JOKI-0) didn't happen; if JOKI-0 is fixed, remove the entry.",
    );
  });

  test("a disclosure button whose Enter and Space change nothing fails, naming both keys", async () => {
    const view = render(markup('<div><button type="button" aria-expanded="false">Shipping</button></div>'));
    const failure = await checkPattern(view.container, "disclosure").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('button "Shipping": Enter should show or hide its content and flip aria-expanded');
    expect(failure).toContain('button "Shipping": Space should show or hide its content and flip aria-expanded');
  });

  test("tabs that show the panel of a tab that isn't selected fail, naming the panel", async () => {
    const view = render(InstallTabs);
    view.container.querySelectorAll('[role="tabpanel"]')[2]!.removeAttribute("hidden");
    await expect(checkPattern(view.container, "tabs")).rejects.toThrow(
      'div[role=tabpanel] "yarn": is shown, but its tab button[role=tab] "yarn" isn\'t selected (APG tabs).',
    );
  });

  test("a progressbar passes when named and in range or indeterminate, and fails when unnamed or out of range", async () => {
    const determinate = render(
      markup('<div role="progressbar" aria-label="Upload" aria-valuemin="0" aria-valuemax="100" aria-valuenow="40"></div>'),
    );
    await checkPattern(determinate.container, "progressbar");
    determinate.unmount();

    const indeterminate = render(
      markup('<div role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"></div>'),
    );
    await checkPattern(indeterminate.container, "progressbar");
    indeterminate.unmount();

    const broken = render(
      markup('<div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="150"></div>'),
    );
    const failure = await checkPattern(broken.container, "progressbar").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("has aria-valuenow (150) outside [0, 100]");
  });

  test("a meter passes when named and in range, and fails when unnamed, missing aria-valuenow, or out of range", async () => {
    const valid = render(
      markup('<div role="meter" aria-label="Storage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="60"></div>'),
    );
    await checkPattern(valid.container, "meter");
    valid.unmount();

    const missingValue = render(markup('<div role="meter" aria-label="Storage" aria-valuemin="0" aria-valuemax="100"></div>'));
    const missingFailure = await checkPattern(missingValue.container, "meter").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(missingFailure).toContain("has no aria-valuenow; a meter always has a numeric value");
    missingValue.unmount();

    const broken = render(markup('<div role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="150"></div>'));
    const failure = await checkPattern(broken.container, "meter").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("has aria-valuenow (150) outside [0, 100]");
  });

  test("a radiogroup with two checked radios and no arrow navigation fails", async () => {
    const view = render(
      markup(
        '<div role="radiogroup" aria-label="Plan"><button type="button" role="radio" aria-checked="true" tabindex="0">Free</button><button type="button" role="radio" aria-checked="true" tabindex="-1">Pro</button></div>',
      ),
    );
    const failure = await checkPattern(view.container, "radiogroup").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has 2 checked radios; one is checked at most (APG radio group).");
    expect(failure).toContain("ArrowDown should move focus to the next radio");
  });

  test("a switch without aria-checked or whose Space changes nothing fails", async () => {
    const view = render(
      markup(
        '<div><button type="button" role="switch">Wi-Fi</button><button type="button" role="switch" aria-checked="false">Airplane</button></div>',
      ),
    );
    const failure = await checkPattern(view.container, "switch").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('button[role=switch] "Wi-Fi": has no aria-checked');
    expect(failure).toContain('button[role=switch] "Airplane": Space should change aria-checked from "false"');
  });

  test("a checkbox without aria-checked or whose Space changes nothing fails", async () => {
    const view = render(
      markup(
        '<div><button type="button" role="checkbox">Terms</button><button type="button" role="checkbox" aria-checked="mixed">All</button></div>',
      ),
    );
    const failure = await checkPattern(view.container, "checkbox").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('button[role=checkbox] "Terms": has no aria-checked');
    expect(failure).toContain('button[role=checkbox] "All": Space should change aria-checked from "mixed"');
  });

  test("an alertdialog without aria-describedby, aria-modal, or focus inside fails", async () => {
    const view = render(
      markup(
        '<div role="alertdialog" aria-label="Delete project"><button type="button">Cancel</button></div>',
      ),
    );
    const failure = await checkPattern(view.container, "alertdialog").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no aria-describedby");
    expect(failure).toContain('has no aria-modal="true"');
    expect(failure).toContain("opening an alert dialog moves focus into it");
  });

  test("a tooltip without trigger reference or that ignores focus and Escape fails", async () => {
    const unreferenced = render(markup('<div><button type="button">Copy</button><div role="tooltip">Copy link</div></div>'));
    const unrefFailure = await checkPattern(unreferenced.container, "tooltip").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(unrefFailure).toContain("is not referenced by a trigger's aria-describedby or aria-labelledby");
    unreferenced.unmount();

    const staticTip = render(
      markup(
        '<div><button type="button" aria-describedby="tip-1">Copy</button><div id="tip-1" role="tooltip">Copy link<button type="button">Inside</button></div></div>',
      ),
    );
    const staticFailure = await checkPattern(staticTip.container, "tooltip").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(staticFailure).toContain("has 1 tab stop");
    expect(staticFailure).toContain("Escape should close it");
  });

  test("a toggle button whose Space and Enter change nothing fails, naming both keys", async () => {
    const view = render(markup('<div><button type="button" aria-pressed="false">Bookmark</button></div>'));
    const failure = await checkPattern(view.container, "toggle").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('button "Bookmark": Space should change aria-pressed from "false"');
    expect(failure).toContain('button "Bookmark": Enter should change aria-pressed from "false"');
  });

  test("a toggle group with two tab stops and no arrow navigation fails", async () => {
    const view = render(
      markup(
        '<div role="group" aria-label="Align"><button type="button" aria-pressed="true" tabindex="0">Left</button><button type="button" aria-pressed="false" tabindex="0">Right</button></div>',
      ),
    );
    const failure = await checkPattern(view.container, "toggle-group").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has 2 tab stops");
    expect(failure).toContain("ArrowRight should move focus to the next toggle");
  });

  test("a toolbar with two tab stops, unnamed alongside another toolbar, and no arrow navigation fails", async () => {
    const view = render(
      markup(
        '<div><div role="toolbar"><button type="button" tabindex="0">Cut</button><button type="button" tabindex="0">Copy</button></div><div role="toolbar" aria-label="Secondary"><button type="button">Paste</button></div></div>',
      ),
    );
    const failure = await checkPattern(view.container, "toolbar").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("has 2 tab stops");
    expect(failure).toContain("ArrowRight should move focus to the next control");
  });

  test("a slider without aria-valuenow, name, or keyboard movement fails", async () => {
    const view = render(
      markup(
        '<div><div role="slider" tabindex="0"></div><div role="slider" aria-label="Volume" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"></div></div>',
      ),
    );
    const failure = await checkPattern(view.container, "slider").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("has no aria-valuenow");
    expect(failure).toContain("ArrowUp should raise the value from 50, but it's 50");
    expect(failure).toContain("End should set the value to its maximum, 100, but it's 50");
  });

  test("a spinbutton without a name, with out-of-range value, tabbable stepper, or inert arrows/Home/End fails", async () => {
    const broken = render(
      markup(
        '<div><input id="qty-1" role="spinbutton" aria-valuemin="0" aria-valuemax="10" aria-valuenow="20" /><button type="button" aria-controls="qty-1">+</button><input role="spinbutton" aria-label="Inert" aria-valuemin="0" aria-valuemax="10" aria-valuenow="5" /></div>',
      ),
    );
    const failure = await checkPattern(broken.container, "spinbutton").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("has aria-valuenow (20) above aria-valuemax (10)");
    expect(failure).toContain("is a stepper button in the tab order");
    expect(failure).toContain("ArrowDown should lower aria-valuenow from 20");
    expect(failure).toContain("End should set aria-valuenow to the maximum (10), but it's 5");
    expect(failure).toContain("Home should set aria-valuenow to the minimum (0)");
  });

  test("a menu with missing aria-checked or two checked radios in one group fails", async () => {
    const view = render(
      markup(
        '<div><button type="button" aria-haspopup="menu" aria-expanded="true" aria-controls="m-1">View</button><div id="m-1" role="menu"><button type="button" role="menuitemcheckbox" tabindex="-1">Sidebar</button><div role="group" aria-label="Sort"><button type="button" role="menuitemradio" aria-checked="true" tabindex="-1">Name</button><button type="button" role="menuitemradio" aria-checked="true" tabindex="-1">Date</button></div></div></div>',
      ),
    );
    view.container.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!.focus();
    const failure = await checkPattern(view.container, "menu").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('button[role=menuitemcheckbox] "Sidebar": has no aria-checked');
    expect(failure).toContain('div[role=group] "Sort": has 2 checked menuitemradio items; one is checked at most (APG menu).');
  });

  test("a menubar with missing aria-expanded, two tab stops, and inert arrows fails", async () => {
    const broken = render(
      markup(
        '<div role="menubar" aria-label="App"><button type="button" role="menuitem" aria-haspopup="menu" tabindex="0">File</button><button type="button" role="menuitem" aria-haspopup="menu" aria-expanded="false" tabindex="0">Edit</button></div>',
      ),
    );
    const failure = await checkPattern(broken.container, "menubar").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('opens a menu but has no aria-expanded, "true" or "false"');
    expect(failure).toContain("has 2 tab stops");
    expect(failure).toContain("ArrowRight should move focus to the next item");
  });

  test("a trigger-menu with textbox aria-expanded, missing autocomplete, or inert ArrowDown/Escape fails", async () => {
    const broken = render(
      markup(
        '<div><textarea aria-label="Message" aria-expanded="true" aria-haspopup="listbox" aria-controls="tm-list"></textarea><div id="tm-list" role="listbox"><div id="tm-o1" role="option" aria-selected="true">Alice</div><div id="tm-o2" role="option" aria-selected="false">Bob</div></div></div>',
      ),
    );
    const failure = await checkPattern(broken.container, "trigger-menu").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain('has no aria-autocomplete="list"');
    expect(failure).toContain("is a textbox and must not carry aria-expanded");
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("ArrowDown should make an option active with aria-activedescendant");
  });

  test("a feed without a name, bad aria-posinset/aria-setsize, or inert PageDown fails", async () => {
    const broken = render(
      markup(
        '<div role="feed" aria-busy="yes"><div role="article" tabindex="0" aria-posinset="2" aria-setsize="5">First</div><div role="article" tabindex="-1" aria-posinset="2" aria-setsize="5">Second</div></div>',
      ),
    );
    const failure = await checkPattern(broken.container, "feed").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain('aria-busy must be "true" or "false"');
    expect(failure).toContain('has aria-posinset="2", expected "1"');
    expect(failure).toContain('has aria-setsize="5", expected "2" or "-1"');
    expect(failure).toContain("PageDown should move focus to the next article");
  });

  test("a carousel without aria-roledescription, slide role description, or working indicator tabs fails", async () => {
    const broken = render(
      markup(
        '<div role="region"><div aria-live="assertive"><div role="group">Slide 1</div></div><div role="tablist" aria-label="Slides"><button type="button" role="tab" tabindex="0" aria-selected="false">1</button><button type="button" role="tab" tabindex="0" aria-selected="false">2</button></div></div>',
      ),
    );
    const failure = await checkPattern(broken.container, "carousel").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain('has no aria-roledescription="carousel"');
    expect(failure).toContain('has role="group" without aria-roledescription="slide"');
    expect(failure).toContain('has aria-live="assertive", expected "polite" or "off"');
    expect(failure).toContain("has 0 selected indicators");
    expect(failure).toContain("has 2 tab stops");
    expect(failure).toContain("ArrowRight should move focus to the next indicator");
  });

  test("a window splitter that follows the pattern passes in both directions, horizontal, vertical, collapsible, and with a disabled handle", async () => {
    await checkPatternInBothDirections(
      "window-splitter",
      async (container) => {
        render(WindowSplitterFixture, {
          container,
          props: { collapsible: true, withDisabledSecond: true },
        });
      },
      { collapsible: true },
    );

    await checkPatternInBothDirections("window-splitter", async (container) => {
      render(WindowSplitterFixture, {
        container,
        props: { orientation: "horizontal" },
      });
    });
  });

  test("a window splitter with missing attributes, out-of-range value, or disabled tab stop fails", async () => {
    const broken = render(
      markup(
        '<div><div id="p1">One</div><div role="separator" aria-orientation="diagonal" aria-valuemin="60" aria-valuemax="40" aria-valuenow="50"></div><div role="separator" aria-label="Locked" aria-orientation="vertical" aria-controls="p1" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-disabled="true" tabindex="0"></div></div>',
      ),
    );
    const failure = await checkPattern(broken.container, "window-splitter").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain('has invalid aria-orientation "diagonal"');
    expect(failure).toContain("has no aria-controls");
    expect(failure).toContain("has aria-valuemin (60) greater than aria-valuemax (40)");
    expect(failure).toContain("isn't a tab stop");
    expect(failure).toContain("is disabled but still in the tab order");
  });

  test("a window splitter whose arrows ignore RTL, move on cross-axis, or fail Home/End/Enter fails", async () => {
    const checkSplitter = (faults: readonly SplitterFault[], collapsible = false) =>
      checkPatternInBothDirections(
        "window-splitter",
        async (container) => {
          render(WindowSplitterFixture, { container, props: { faults, collapsible } });
        },
        { collapsible },
      ).then(
        () => "passed",
        (error: Error) => error.message,
      );

    const rtlFailure = await checkSplitter(["ignores-direction"]);
    expect(rtlFailure).not.toContain("left to right");
    expect(rtlFailure).toContain("with the window-splitter pattern, right to left:");
    expect(rtlFailure).toContain("ArrowLeft should raise aria-valuenow");

    const keyFailure = await checkSplitter(["moves-cross-axis", "inert-home-end", "inert-enter"], true);
    expect(keyFailure).toContain("ArrowUp is across the splitter's axis");
    expect(keyFailure).toContain("Enter should toggle the collapsible pane");
    expect(keyFailure).toContain("End should set aria-valuenow to its maximum");
    expect(keyFailure).toContain("Home should set aria-valuenow to its minimum");

    const restoreFailure = await checkSplitter(["broken-enter-restore"], true);
    expect(restoreFailure).toContain("second Enter should restore aria-valuenow to 40, but it's 20");

    const partialEnterFailure = await checkSplitter(["partial-enter"], true);
    expect(partialEnterFailure).toContain("Enter should collapse or expand to an endpoint (0 or 80), not 45");
  });

  test("a calendar grid without name, 7 headers, aria-selected, single tab stop, or working keys fails", async () => {
    const broken = render(
      markup(
        '<table role="grid"><thead><tr role="row"><th role="columnheader">Sun</th><th role="columnheader">Mon</th></tr></thead><tbody><tr role="row"><td role="gridcell" tabindex="0">1</td><td role="gridcell" tabindex="0" aria-selected="false">2</td></tr></tbody></table>',
      ),
    );
    const failure = await checkPattern(broken.container, "calendar").then(
      () => "passed",
      (error: Error) => error.message,
    );
    expect(failure).toContain("has no accessible name");
    expect(failure).toContain("has 2 columnheader elements; a calendar grid has 7 weekday headers");
    expect(failure).toContain("has no aria-selected");
    expect(failure).toContain("has 2 tab stops; a calendar grid has exactly one roving tab stop");
    expect(failure).toContain("ArrowRight and ArrowLeft did not move focus to another day");
  });
});
