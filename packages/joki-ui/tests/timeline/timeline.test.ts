import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import {
  JokiTimelineConnector,
  JokiTimelineDescription,
  JokiTimelineItem,
  JokiTimelineMarker,
  JokiTimelineTime,
  JokiTimelineTitle,
  type TimelineOrientation,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { accessibleName, ids } from "../shared/support/pattern-dom.ts";
import TimelinePlayground from "./fixtures/TimelinePlayground.vue";

const timeline = (role: "list" | "feed" = "list") => screen.getByRole(role, { name: "Order history" });
const eventNamed = (name: string, role: "listitem" | "article" = "listitem") =>
  screen.getByRole(role, { name });
const button = (name: string) => screen.getByRole("button", { name });
const focused = (el: () => Element) => waitFor(() => expect(document.activeElement).toBe(el()));

function accessibleDescription(el: Element): string {
  return ids(el, "aria-describedby")
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

describe("JokiTimeline: a list of events", () => {
  test("the events are a named list of list items, named by title and described by time and description", async () => {
    render(TimelinePlayground);
    const root = timeline("list");
    expect(within(root).getAllByRole("listitem")).toHaveLength(4);
    expect(root.getAttribute("data-orientation")).toBe("vertical");

    const shipped = eventNamed("Shipped");
    expect(accessibleName(shipped)).toBe("Shipped");
    await waitFor(() =>
      expect(accessibleDescription(shipped)).toBe("Nov 3 On its way with the carrier."),
    );

    const timeEl = shipped.querySelector("time");
    expect(timeEl?.getAttribute("datetime")).toBe("2026-11-03");
    expect(timeEl?.textContent?.trim()).toBe("Nov 3");
  });

  test("Tab lands on the current event, then on the links inside it, then leaves", async () => {
    render(TimelinePlayground);
    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused(() => eventNamed("Shipped"));
    await userEvent.keyboard("{Tab}");
    await focused(() => screen.getByRole("link", { name: "Track package" }));
    await userEvent.keyboard("{Tab}");
    await focused(() => button("After"));
  });

  test("the current event says it's the current step and each event and its parts show status", () => {
    render(TimelinePlayground);
    const packed = eventNamed("Packed");
    const shipped = eventNamed("Shipped");
    const delivered = eventNamed("Delivered");

    expect(shipped.getAttribute("aria-current")).toBe("step");
    expect(packed.hasAttribute("aria-current")).toBe(false);

    expect(packed.getAttribute("data-state")).toBe("complete");
    expect(shipped.getAttribute("data-state")).toBe("current");
    expect(delivered.getAttribute("data-state")).toBe("upcoming");

    for (const part of ["marker", "connector", "time", "title", "description"]) {
      const partEl = packed.querySelector(`[data-part="${part}"]`);
      expect(partEl?.getAttribute("data-state")).toBe("complete");
      expect(partEl?.getAttribute("data-orientation")).toBe("vertical");
    }
  });

  test("markers and connectors are hidden from assistive technology", () => {
    render(TimelinePlayground);
    const packed = eventNamed("Packed");
    for (const part of ["marker", "connector"]) {
      expect(packed.querySelector(`[data-part="${part}"]`)?.getAttribute("aria-hidden")).toBe("true");
    }
  });

  test("ArrowDown, ArrowUp, Home, End, and wrapping move between events while ArrowLeft/Right and PageDown do nothing", async () => {
    render(TimelinePlayground);
    eventNamed("Order placed").focus();

    await userEvent.keyboard("{ArrowDown}");
    await focused(() => eventNamed("Packed"));
    await userEvent.keyboard("{ArrowDown}");
    await focused(() => eventNamed("Shipped"));
    await userEvent.keyboard("{ArrowUp}");
    await focused(() => eventNamed("Packed"));

    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{PageDown}");
    expect(document.activeElement).toBe(eventNamed("Packed"));

    await userEvent.keyboard("{End}");
    await focused(() => eventNamed("Delivered"));
    await userEvent.keyboard("{ArrowDown}");
    await focused(() => eventNamed("Order placed"));
    await userEvent.keyboard("{ArrowUp}");
    await focused(() => eventNamed("Delivered"));
    await userEvent.keyboard("{Home}");
    await focused(() => eventNamed("Order placed"));
  });

  test("arrow keys on a link inside an event leave focus on the link", async () => {
    render(TimelinePlayground);
    const link = screen.getByRole("link", { name: "Track package" });
    link.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(link);
  });

  test("Tab comes back to the event focused last, with only one tab stop in the list", async () => {
    render(TimelinePlayground);
    expect(timeline().querySelectorAll('[role="listitem"][tabindex="0"]')).toHaveLength(1);

    eventNamed("Packed").focus();
    await userEvent.keyboard("{ArrowUp}");
    await focused(() => eventNamed("Order placed"));

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused(() => eventNamed("Order placed"));
    expect(timeline().querySelectorAll('[role="listitem"][tabindex="0"]')).toHaveLength(1);
  });

  test("marks first/last events, updates on prepend and reverse, and publishes --joki-timeline-count and --joki-timeline-index", async () => {
    render(TimelinePlayground);
    const root = timeline();

    await waitFor(() => expect(eventNamed("Order placed").hasAttribute("data-first")).toBe(true));
    expect(eventNamed("Delivered").hasAttribute("data-last")).toBe(true);
    expect(eventNamed("Packed").hasAttribute("data-first")).toBe(false);
    expect(root.style.getPropertyValue("--joki-timeline-count")).toBe("4");
    expect(eventNamed("Shipped").style.getPropertyValue("--joki-timeline-index")).toBe("2");

    await userEvent.click(button("Add Event"));
    await waitFor(() => expect(eventNamed("Payment confirmed").hasAttribute("data-first")).toBe(true));
    expect(eventNamed("Order placed").hasAttribute("data-first")).toBe(false);
    expect(root.style.getPropertyValue("--joki-timeline-count")).toBe("5");
    expect(eventNamed("Shipped").style.getPropertyValue("--joki-timeline-index")).toBe("3");

    await userEvent.click(button("Reverse"));
    await waitFor(() => expect(eventNamed("Delivered").hasAttribute("data-first")).toBe(true));
    expect(eventNamed("Payment confirmed").hasAttribute("data-last")).toBe(true);
    expect(eventNamed("Delivered").style.getPropertyValue("--joki-timeline-index")).toBe("0");

    eventNamed("Delivered").focus();
    await userEvent.keyboard("{ArrowDown}");
    await focused(() => eventNamed("Shipped"));
  });

  test("the tab stop follows the current step when it moves before focus enters, and recovers when a remembered item is removed", async () => {
    render(TimelinePlayground);
    await userEvent.click(button("Advance"));

    const delivered = eventNamed("Delivered");
    await waitFor(() => expect(delivered.getAttribute("aria-current")).toBe("step"));
    expect(delivered.getAttribute("tabindex")).toBe("0");
    expect(eventNamed("Shipped").getAttribute("tabindex")).toBe("-1");

    await userEvent.click(button("Focus Current"));
    await focused(() => eventNamed("Shipped"));
    expect(eventNamed("Shipped").getAttribute("tabindex")).toBe("0");

    await userEvent.click(button("Remove Shipped"));
    await waitFor(() =>
      expect(timeline().querySelectorAll('[role="listitem"][tabindex="0"]')).toHaveLength(1),
    );
    expect(eventNamed("Delivered").getAttribute("tabindex")).toBe("0");
  });

  test("exposed focus(value?) moves focus to a named event or the current tab stop", async () => {
    render(TimelinePlayground);
    await userEvent.click(button("Focus Current"));
    await focused(() => eventNamed("Shipped"));

    eventNamed("Packed").focus();
    button("Before").focus();
    await userEvent.click(button("Focus Tab Stop"));
    await focused(() => eventNamed("Packed"));
  });

  test("a list that doesn't loop stops arrow keys at either end", async () => {
    render(TimelinePlayground, { props: { loop: false } });
    eventNamed("Delivered").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(eventNamed("Delivered"));

    await userEvent.keyboard("{Home}");
    await focused(() => eventNamed("Order placed"));
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(eventNamed("Order placed"));
  });

  test("a list ignores busy and normalizes unknown orientation to vertical", () => {
    render(TimelinePlayground, {
      props: { busy: true, orientation: "Horizontal" as unknown as TimelineOrientation },
    });
    const root = timeline("list");
    expect(root.hasAttribute("aria-busy")).toBe(false);
    expect(root.hasAttribute("data-busy")).toBe(false);
    expect(root.getAttribute("data-orientation")).toBe("vertical");
  });

  test("horizontal orientation uses ArrowRight/ArrowLeft, ignores ArrowDown/ArrowUp, and swaps in RTL", async () => {
    const view = render(TimelinePlayground, { props: { orientation: "horizontal" } });
    expect(timeline().getAttribute("data-orientation")).toBe("horizontal");

    eventNamed("Order placed").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => eventNamed("Packed"));
    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => eventNamed("Order placed"));
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(eventNamed("Order placed"));
    view.unmount();

    const rtlHost = document.body.appendChild(document.createElement("div"));
    rtlHost.dir = "rtl";
    try {
      render(TimelinePlayground, { container: rtlHost, props: { orientation: "horizontal" } });
      eventNamed("Order placed").focus();
      await userEvent.keyboard("{ArrowLeft}");
      await focused(() => eventNamed("Packed"));
      await userEvent.keyboard("{ArrowRight}");
      await focused(() => eventNamed("Order placed"));
    } finally {
      rtlHost.remove();
    }
  });

  test("vertical timeline keeps ArrowDown/ArrowUp in RTL", async () => {
    const rtlHost = document.body.appendChild(document.createElement("div"));
    rtlHost.dir = "rtl";
    try {
      render(TimelinePlayground, { container: rtlHost });
      eventNamed("Order placed").focus();
      await userEvent.keyboard("{ArrowDown}");
      await focused(() => eventNamed("Packed"));
      await userEvent.keyboard("{ArrowLeft}");
      expect(document.activeElement).toBe(eventNamed("Packed"));
    } finally {
      rtlHost.remove();
    }
  });

  test("omits aria-labelledby on mounted items that render no JokiTimelineTitle", async () => {
    render(TimelinePlayground, { props: { omitTitles: true } });
    const items = within(timeline()).getAllByRole("listitem");
    await waitFor(() => expect(items[0]!.hasAttribute("aria-labelledby")).toBe(false));
  });

  test.each([
    { name: "JokiTimelineItem", component: JokiTimelineItem, parent: "JokiTimeline" },
    { name: "JokiTimelineMarker", component: JokiTimelineMarker, parent: "JokiTimelineItem" },
    { name: "JokiTimelineConnector", component: JokiTimelineConnector, parent: "JokiTimelineItem" },
    { name: "JokiTimelineTime", component: JokiTimelineTime, parent: "JokiTimelineItem" },
    { name: "JokiTimelineTitle", component: JokiTimelineTitle, parent: "JokiTimelineItem" },
    { name: "JokiTimelineDescription", component: JokiTimelineDescription, parent: "JokiTimelineItem" },
  ])("$name outside $parent throws a helpful error", ({ name, component, parent }) => {
    expect(() => render(component)).toThrow(`<${name}> must be used inside <${parent}>`);
  });
});

describe("JokiTimeline: a feed", () => {
  test("renders role=feed and role=article with aria-posinset and aria-setsize, and updates on add and DOM reparenting", async () => {
    render(TimelinePlayground, { props: { feed: true } });
    const feed = timeline("feed");
    expect(within(feed).getAllByRole("article")).toHaveLength(4);
    expect(feed.hasAttribute("aria-busy")).toBe(false);

    const shipped = eventNamed("Shipped", "article");
    await waitFor(() => expect(shipped.getAttribute("aria-posinset")).toBe("3"));
    expect(shipped.getAttribute("aria-setsize")).toBe("4");

    await userEvent.click(button("Add Event"));
    await waitFor(() =>
      expect(eventNamed("Payment confirmed", "article").getAttribute("aria-posinset")).toBe("1"),
    );
    expect(eventNamed("Shipped", "article").getAttribute("aria-posinset")).toBe("4");
    expect(eventNamed("Shipped", "article").getAttribute("aria-setsize")).toBe("5");

    const wrapper = feed.ownerDocument.createElement("div");
    wrapper.append(...feed.querySelectorAll('[role="article"]'));
    feed.append(wrapper);
    await waitFor(() =>
      expect(eventNamed("Shipped", "article").getAttribute("aria-posinset")).toBe("4"),
    );

    const items = feed.querySelectorAll('[role="article"]');
    items[0]!.before(items[items.length - 1]!);
    const delivered = eventNamed("Delivered", "article");
    await waitFor(() => expect(delivered.getAttribute("aria-posinset")).toBe("1"));
    expect(delivered.hasAttribute("data-first")).toBe(true);
    expect(eventNamed("Shipped", "article").getAttribute("aria-posinset")).toBe("5");
    expect(delivered.style.getPropertyValue("--joki-timeline-index")).toBe("0");
  });

  test("PageDown and PageUp move between articles including from nested links, and stop at ends", async () => {
    render(TimelinePlayground, { props: { feed: true } });
    eventNamed("Packed", "article").focus();
    await userEvent.keyboard("{PageDown}");
    await focused(() => eventNamed("Shipped", "article"));
    await userEvent.keyboard("{PageUp}");
    await focused(() => eventNamed("Packed", "article"));

    screen.getByRole("link", { name: "Track package" }).focus();
    await userEvent.keyboard("{PageDown}");
    await focused(() => eventNamed("Delivered", "article"));

    await userEvent.keyboard("{PageDown}");
    expect(document.activeElement).toBe(eventNamed("Delivered", "article"));
  });

  test("a busy feed sets aria-busy and data-busy", () => {
    render(TimelinePlayground, { props: { feed: true, busy: true } });
    const feed = timeline("feed");
    expect(feed.getAttribute("aria-busy")).toBe("true");
    expect(feed.hasAttribute("data-busy")).toBe(true);
  });

  test("feed timeline passes the WAI-ARIA feed pattern check in both directions", async () => {
    await checkPatternInBothDirections("feed", async (container) => {
      render(TimelinePlayground, { container, props: { feed: true } });
    });
  });
});

describe("JokiTimeline on the server", () => {
  test("server HTML renders a list with one tab stop, current step, semantic time, and title references", async () => {
    const page = document.createElement("div");
    page.innerHTML = await renderToHtml("./fixtures/TimelinePlayground.vue", {});

    expect(page.querySelectorAll('[role="list"]')).toHaveLength(1);
    const items = [...page.querySelectorAll('[role="listitem"]')];
    expect(items).toHaveLength(4);
    expect(page.querySelectorAll('[role="listitem"][tabindex="0"]')).toHaveLength(1);

    const current = page.querySelector('[aria-current="step"]');
    expect(current?.querySelector('[data-part="title"]')?.textContent?.trim()).toBe("Shipped");
    expect(current?.getAttribute("data-state")).toBe("current");

    const titleId = current?.getAttribute("aria-labelledby");
    expect(titleId).toBeTruthy();
    expect(page.querySelector(`#${CSS.escape(titleId!)}`)?.textContent?.trim()).toBe("Shipped");
    expect(current?.querySelector("time")?.getAttribute("datetime")).toBe("2026-11-03");
  });

  test("hydrates without mismatches and reconciles tab stop, descriptions, and keyboard navigation", async () => {
    const html = await renderToHtml("./fixtures/TimelinePlayground.vue", {});
    const { container } = await hydrate(TimelinePlayground, { html });

    const shipped = within(container).getByRole("listitem", { name: "Shipped" });
    await waitFor(() => expect(shipped.getAttribute("tabindex")).toBe("0"));
    expect(container.querySelectorAll('[role="listitem"][tabindex="0"]')).toHaveLength(1);
    expect(accessibleDescription(shipped)).toBe("Nov 3 On its way with the carrier.");

    within(container).getByRole("listitem", { name: "Order placed" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    const packed = within(container).getByRole("listitem", { name: "Packed" });
    await waitFor(() => expect(document.activeElement).toBe(packed));
  });

  test("feed SSR HTML hydrates without mismatches and responds to PageDown", async () => {
    const props = { feed: true, busy: true };
    const html = await renderToHtml("./fixtures/TimelinePlayground.vue", props);
    const page = document.createElement("div");
    page.innerHTML = html;
    expect(page.querySelector('[role="feed"]')?.getAttribute("aria-busy")).toBe("true");
    expect(page.querySelectorAll('[role="article"]')).toHaveLength(4);

    const { container } = await hydrate(TimelinePlayground, { html, props });
    const packed = within(container).getByRole("article", { name: "Packed" });
    expect(packed.getAttribute("aria-posinset")).toBe("2");
    expect(packed.getAttribute("aria-setsize")).toBe("4");

    packed.focus();
    await userEvent.keyboard("{PageDown}");
    const shipped = within(container).getByRole("article", { name: "Shipped" });
    await waitFor(() => expect(document.activeElement).toBe(shipped));
  });
});
