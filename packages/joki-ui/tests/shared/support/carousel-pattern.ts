import { isRtl, withRole } from "./pattern-dom.ts";
import {
  arrowsFor,
  checkNavigation,
  checkTabStop,
  currentItem,
  enter,
  findWidget,
  orientationOf,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

export async function carouselPattern(run: PatternRun): Promise<void> {
  const source = "carousel";
  const region = findWidget(run, ["region"]);
  if (region === undefined) {
    run.problem(run.root, 'has no element with role="region", so it isn\'t a carousel (APG carousel).');
    return;
  }
  run.watch(region);
  run.requireName(region, source);

  if (region.getAttribute("aria-roledescription") !== "carousel") {
    run.problem(region, 'has no aria-roledescription="carousel" (APG carousel).');
  }

  const allSlides = [...region.querySelectorAll('[role="group"]')];
  if (allSlides.length === 0) {
    run.problem(region, 'has no slide with role="group" (APG carousel).');
  }
  for (const slide of allSlides) {
    if (slide.getAttribute("aria-roledescription") !== "slide") {
      run.problem(slide, 'has role="group" without aria-roledescription="slide" (APG carousel).');
    }
    if (!slide.hasAttribute("inert") && slide.getAttribute("aria-hidden") !== "true") {
      run.requireName(slide, source);
    }
  }

  const liveRegion = region.querySelector("[aria-live]");
  if (liveRegion !== null) {
    const live = liveRegion.getAttribute("aria-live");
    if (live !== "polite" && live !== "off") {
      run.problem(liveRegion, `has aria-live="${live}", expected "polite" or "off" (APG carousel).`);
    }
  }

  const tablist = withRole(region, ["tablist"])[0];
  if (tablist === undefined) return;
  run.watch(tablist);
  run.requireName(tablist, source);
  run.checkOwned(tablist, ["tab"], source);

  const tabs = () => withRole(tablist, ["tab"]);
  const items = tabs();
  if (items.length === 0) {
    run.problem(tablist, "owns no tab indicator (APG carousel).");
    return;
  }

  const selected = items.filter((tab) => tab.getAttribute("aria-selected") === "true");
  if (selected.length !== 1) {
    run.problem(tablist, `has ${selected.length} selected indicators; exactly one is selected (APG carousel).`);
  }

  const composite: Composite = {
    container: tablist,
    items: tabs,
    noun: "indicator",
    source,
  };
  checkTabStop(run, composite, true);
  if (items.length < 2) return;

  await enter(run, composite);
  if (currentItem(run, composite) === undefined) return;
  const arrows = arrowsFor(orientationOf(tablist), isRtl(tablist));
  await checkNavigation(run, composite, arrows);
}
