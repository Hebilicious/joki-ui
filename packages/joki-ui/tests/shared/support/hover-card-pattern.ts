import { describe, tabStops } from "./pattern-dom.ts";
import { controlsOf, findWidget, isShown, type PatternRun } from "./pattern-run.ts";

export async function hoverCard(run: PatternRun): Promise<void> {
  const source = "hover-card";
  const popup = findWidget(run, ["region", "dialog"]);
  if (!isShown(popup)) {
    run.problem(run.root, "has no open hover card; open it before checking the hover-card pattern.");
    return;
  }
  run.watch(popup);
  run.requireName(popup, source);

  const trigger = controlsOf(popup)[0];
  if (trigger === undefined) {
    run.problem(popup, "has no trigger with aria-controls naming it (WCAG 1.4.13 / hover-card).");
    return;
  }
  run.watch(trigger);
  run.requireName(trigger, source);

  if (trigger.getAttribute("aria-expanded") !== "true") {
    run.problem(trigger, 'has aria-expanded="true" while its hover card is open (hover-card).');
  }
  if (!tabStops(trigger).includes(trigger)) {
    run.problem(trigger, "isn't a tab stop; a hover-card trigger takes Tab (hover-card).");
  }

  const cardStops = tabStops(popup);
  if (run.active === trigger && cardStops.length > 0) {
    await run.press("Tab");
    if (!popup.contains(run.active)) {
      run.problem(
        popup,
        `Tab from trigger should flow into the card, but landed on ${describe(run.active)} (hover-card).`,
      );
    } else {
      await run.press("Shift+Tab");
      if (run.active !== trigger) {
        run.problem(
          trigger,
          `Shift+Tab from the first card control should return here, but landed on ${describe(run.active)} (hover-card).`,
        );
      }
      if (!isShown(popup)) {
        run.problem(popup, "Shift+Tab back to the trigger should keep the hover card open (hover-card).");
        return;
      }
      await run.press("Tab");
    }
  }

  await run.press("Escape");
  const now = (popup.id && run.doc.getElementById(popup.id)) || popup;
  if (isShown(now)) {
    run.problem(popup, "Escape should always dismiss the hover card (WCAG 1.4.13).");
    return;
  }
  if (trigger.getAttribute("aria-expanded") !== "false") {
    run.problem(trigger, 'should have aria-expanded="false" once its hover card closes (hover-card).');
  }
  if (cardStops.length > 0 && run.active !== trigger) {
    run.problem(
      trigger,
      `focus should return here when Escape closes ${describe(popup)}, but went to ${describe(run.active)} (hover-card).`,
    );
  }
}
