import { describe, isEditable, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import {
  checkTabStop,
  currentItem,
  expectStep,
  isShown,
  popupOf,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

const isSelected = (el: Element) => el.getAttribute("aria-selected") === "true";

function findTriggerField(run: PatternRun): Element | undefined {
  const candidates = [run.root, ...run.root.querySelectorAll("*")].filter((el) => {
    const role = roleOf(el);
    return (role === "combobox" || role === "textbox") && isEditable(el);
  });
  return (
    candidates.find((el) => el.getAttribute("aria-haspopup") === "listbox" || el.hasAttribute("aria-controls")) ??
    candidates[0]
  );
}

export async function triggerMenu(run: PatternRun): Promise<void> {
  const source = "trigger-menu";
  const field = findTriggerField(run);
  if (field === undefined) {
    run.problem(run.root, "has no editable textbox or combobox for trigger-menu.");
    return;
  }
  run.requireName(field, source);
  if (!tabStops(field).includes(field)) {
    run.problem(field, `isn't a tab stop; a trigger-menu field takes Tab (APG ${source}).`);
  }
  if (field.getAttribute("aria-autocomplete") !== "list") {
    run.problem(field, `has no aria-autocomplete="list" (APG ${source}).`);
  }
  if (field.getAttribute("aria-haspopup") !== "listbox") {
    run.problem(field, `has no aria-haspopup="listbox" (APG ${source}).`);
  }

  const isCombobox = roleOf(field) === "combobox";
  if (isCombobox) {
    if (field.getAttribute("aria-expanded") !== "true") {
      run.problem(field, `has no aria-expanded="true" while its listbox is open (APG ${source}).`);
    }
  } else if (field.hasAttribute("aria-expanded")) {
    run.problem(field, `is a textbox and must not carry aria-expanded (ARIA ${source}).`);
  }

  const popup = popupOf(field, ["listbox"]);
  if (!isShown(popup)) {
    run.problem(field, `has no open listbox named by aria-controls; open the trigger menu before checking it (APG ${source}).`);
    return;
  }
  run.watch(popup);
  run.requireName(popup, source);
  run.checkOwned(popup, ["option"], source);

  const options = withRole(popup, ["option"]);
  if (options.length === 0) {
    run.problem(popup, `owns no option; a trigger-menu listbox's items have role option (APG ${source}).`);
    return;
  }
  for (const option of options) {
    if (!["true", "false"].includes(option.getAttribute("aria-selected") ?? "")) {
      run.problem(option, `has no aria-selected="true" or "false" (APG ${source}).`);
    }
  }
  const multiple = popup.getAttribute("aria-multiselectable") === "true";
  const selected = options.filter(isSelected);
  if (!multiple && selected.length > 1) {
    run.problem(popup, `has ${selected.length} selected options without aria-multiselectable="true" (APG ${source}).`);
  }

  const composite: Composite = {
    container: popup,
    items: () => withRole(popup, ["option"]),
    noun: "option",
    source,
  };
  checkTabStop(run, composite, false);

  if (run.active !== field) await run.focus(field);

  const stays = (key: string) => {
    if (run.active === field) return true;
    run.problem(
      field,
      `${key} moved DOM focus to ${describe(run.active)}; focus stays in the field with aria-activedescendant naming the option (APG ${source}).`,
    );
    return false;
  };

  if (options.length >= 2) {
    if (currentItem(run, composite) === undefined) {
      await run.press("ArrowDown");
      if (!stays("ArrowDown")) return;
    }
    if (currentItem(run, composite) === undefined) {
      run.problem(field, `ArrowDown should make an option active with aria-activedescendant (APG ${source}).`);
      return;
    }
    await expectStep(run, composite, "ArrowDown", true);
    if (!stays("ArrowDown")) return;
    await expectStep(run, composite, "ArrowUp", false);
    if (!stays("ArrowUp")) return;
  }

  await run.press("Escape");
  const now = (popup.id && run.doc.getElementById(popup.id)) || popup;
  if (isShown(now)) {
    run.problem(popup, `Escape should close the trigger menu (APG ${source}).`);
  }
  if (isCombobox && field.getAttribute("aria-expanded") === "true") {
    run.problem(field, `still has aria-expanded="true" after Escape closed the trigger menu (APG ${source}).`);
  }
  if (field.hasAttribute("aria-activedescendant")) {
    run.problem(field, `still has aria-activedescendant after Escape closed the trigger menu (APG ${source}).`);
  }
  if (run.active !== field) {
    run.problem(
      field,
      `focus should stay here when Escape closes the trigger menu, but went to ${describe(run.active)} (APG ${source}).`,
    );
  }
}
