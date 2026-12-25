import { describe, withRole } from "./pattern-dom.ts";
import {
  currentItem,
  enter,
  expectStep,
  findWidget,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

export async function feedPattern(run: PatternRun): Promise<void> {
  const feed = findWidget(run, ["feed"]);
  if (feed === undefined) {
    run.problem(run.root, "has no element with role feed, so it isn't a feed.");
    return;
  }
  run.watch(feed);
  run.requireName(feed, "feed");

  if (feed.hasAttribute("aria-busy")) {
    const busy = feed.getAttribute("aria-busy");
    if (busy !== "true" && busy !== "false") {
      run.problem(feed, 'aria-busy must be "true" or "false" when set (APG feed).');
    }
  }

  const articles = () => withRole(feed, ["article"]);
  const items = articles();
  if (items.length === 0) {
    run.problem(feed, "owns no article; a feed's items have role article (APG feed).");
    return;
  }

  for (let index = 0; index < items.length; index++) {
    const article = items[index]!;
    run.requireName(article, "feed");
    const pos = Number(article.getAttribute("aria-posinset"));
    if (!Number.isInteger(pos) || pos !== index + 1) {
      run.problem(
        article,
        `has aria-posinset="${article.getAttribute("aria-posinset")}", expected "${index + 1}" (APG feed).`,
      );
    }
    const setSize = Number(article.getAttribute("aria-setsize"));
    if (!Number.isInteger(setSize) || (setSize !== items.length && setSize !== -1)) {
      run.problem(
        article,
        `has aria-setsize="${article.getAttribute("aria-setsize")}", expected "${items.length}" or "-1" (APG feed).`,
      );
    }
  }

  const composite: Composite = {
    container: feed,
    items: articles,
    noun: "article",
    source: "feed",
  };

  const articleTabStops = items.filter((item) => item.getAttribute("tabindex") === "0");
  if (articleTabStops.length > 1) {
    run.problem(
      feed,
      `has ${articleTabStops.length} article tab stops (${articleTabStops.map(describe).join(", ")}); roving articles share one tab stop (APG feed).`,
    );
  } else if (articleTabStops.length === 0 && items.every((item) => item.hasAttribute("tabindex"))) {
    run.problem(feed, "has no article tab stop; one article takes Tab (APG feed).");
  }

  if (items.length < 2) return;

  await enter(run, composite);
  const current = currentItem(run, composite);
  if (current === undefined) return;
  const startIndex = items.indexOf(current);
  if (startIndex < items.length - 1) {
    await expectStep(run, composite, "PageDown", true, false);
    await expectStep(run, composite, "PageUp", false, false);
  } else {
    await expectStep(run, composite, "PageUp", false, false);
    await expectStep(run, composite, "PageDown", true, false);
  }
}
