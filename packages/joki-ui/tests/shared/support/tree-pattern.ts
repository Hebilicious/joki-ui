import { tabStops, withRole } from "./pattern-dom.ts";
import { findWidget, checkTabStop, checkNavigation, type PatternRun } from "./pattern-run.ts";

export async function tree(run: PatternRun): Promise<void> {
  const container = findWidget(run, ["tree"]);
  if (!container) {
    run.problem(run.root, "missing tree");
    return;
  }
  run.requireName(container, "tree");
  const items = () => withRole(container, ["treeitem"]);
  const composite = { container, items, noun: "treeitem", source: "tree" };
  checkTabStop(run, composite, true);
  for (const item of items()) {
    run.requireName(item, "tree");
    for (const attr of ["aria-level", "aria-setsize", "aria-posinset"]) {
      if (!(Number(item.getAttribute(attr)) > 0)) run.problem(item, `invalid ${attr}`);
    }
    if (!["true", "false"].includes(item.getAttribute("aria-selected") ?? ""))
      run.problem(item, "missing selection state");
    if (
      (item.getAttribute("aria-expanded") === "true") !==
      !!item.querySelector(':scope > [role="group"]')
    )
      run.problem(item, "expansion state disagrees with child group");
  }
  const stop = tabStops(container)[0];
  if (stop) {
    await run.focus(stop);
    await checkNavigation(run, composite, { next: "ArrowDown", previous: "ArrowUp" }, false);
  }
}
