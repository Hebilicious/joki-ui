import { render, renderToHtml, screen } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { test, expect } from "vite-plus/test";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import BareMultipleTree from "./fixtures/BareMultipleTree.vue";
import Files from "./fixtures/Files.vue";
import TreeHooksFixture from "./fixtures/TreeHooksFixture.vue";
const item = (name: string) => screen.getByRole("treeitem", { name });
const keys = async (text: string, name: string) => {
  await userEvent.keyboard(text);
  expect(document.activeElement).toBe(item(name));
};
const selected = () => screen.getByRole("status").textContent;
const open = () => screen.getByTestId("open").textContent;

test.each(["ltr", "rtl"])("navigate nested branches in %s", async (dir) => {
  render(Files);
  screen.getByRole("tree").dir = dir;
  const forward = dir === "ltr" ? "{ArrowRight}" : "{ArrowLeft}";
  const back = dir === "ltr" ? "{ArrowLeft}" : "{ArrowRight}";
  item("Source").focus();
  await keys(forward, "Source");
  expect(open()).toBe("src");
  await keys(forward, "Library");
  await keys(forward + forward, "Main");
  await keys(forward, "Main");
  expect(item("Main").getAttribute("aria-level")).toBe("3");
  expect(item("Tests").getAttribute("aria-posinset")).toBe("2");
  expect(item("Tests").getAttribute("aria-setsize")).toBe("2");
  await keys(back, "Library");
  await keys(back, "Library");
  expect(open()).toBe("src");
  await keys(back, "Source");
  await keys("{End}", "Readme");
  await keys("{Home}{ArrowDown}{ArrowDown}", "Tests");
  await keys("{ArrowUp}", "Library");
  expect(selected()).toBe("null");
});
test("asterisk expands only sibling branches and typeahead uses visible labels", async () => {
  render(Files);
  item("Source").focus();
  await keys("*", "Source");
  expect(open()).toBe("src,docs");
  await keys("in", "Intro");
  expect(item("Readme").getAttribute("aria-current")).toBe("page");
  expect(item("Intro").hasAttribute("aria-expanded")).toBe(false);
});
test("click and Enter select only the targeted row, disabled items only take focus", async () => {
  render(Files);
  await userEvent.click(item("Source"));
  expect(selected()).toBe('"src"');
  await userEvent.click(item("Tests"));
  expect(selected()).toBe('"test"');
  expect(open()).toBe("src");
  await keys("{End}{ArrowUp}{Enter}", "Locked");
  expect(selected()).toBe('"test"');
  await keys("{End}{Enter}", "Readme");
  expect(selected()).toBe('"readme"');
});
test("Space toggles multiple selections and Ctrl+A excludes disabled items", async () => {
  render(Files, { props: { multiple: true } });
  item("Source").focus();
  await keys(" {ArrowDown} ", "Docs");
  expect(selected()).toBe('["src","docs"]');
  await keys(" ", "Docs");
  expect(selected()).toBe('["src"]');
  await keys("{Control>}a{/Control}", "Docs");
  expect(selected()).toBe('["src","docs","readme"]');
});
test("external collapse restores focus to the visible ancestor", async () => {
  render(Files, { props: { initial: ["src", "lib"] } });
  item("Main").focus();
  screen.getByRole("button").click();
  await Promise.resolve();
  expect(document.activeElement).toBe(item("Source"));
});
test("passes the tree pattern", async () => {
  await checkPatternInBothDirections("tree", async (container) => {
    render(Files, { container, props: { initial: ["src"] } });
  });
});

test("server rendering includes expanded descendants and one tab stop", async () => {
  const html = await renderToHtml("./fixtures/Files.vue", { initial: ["src", "lib"] });
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.querySelectorAll('[role="treeitem"][tabindex="0"]')).toHaveLength(1);
  expect(doc.querySelector('[aria-level="3"]')?.textContent).toBe("Main");
});

test("collapse while outside updates the tab stop without taking focus", async () => {
  render(Files, { props: { initial: ["src", "lib"] } });
  item("Main").focus();
  const button = screen.getByRole("button");
  await userEvent.click(button);
  expect(document.activeElement).toBe(button);
  expect(item("Source").tabIndex).toBe(0);
});

test("emits data-state, data-disabled, data-current, selected/expanded slot props, and supports as", async () => {
  const view = render(TreeHooksFixture);
  expect(screen.getByRole("tree").tagName).toBe("SECTION");
  expect(item("Readme").dataset.state).toBe("checked");
  expect(item("Readme").hasAttribute("data-current")).toBe(true);
  expect(item("Source").dataset.state).toBe("unchecked");
  expect(item("Locked").hasAttribute("data-disabled")).toBe(true);
  expect(view.container.querySelector('[data-slot-state="src:false:true"]')).not.toBeNull();
  expect(view.container.querySelector('[data-slot-state="readme:true:false"]')).not.toBeNull();

  await userEvent.click(screen.getByText("Source"));
  expect(item("Source").dataset.state).toBe("checked");
  expect(item("Readme").dataset.state).toBe("unchecked");
  expect(view.container.querySelector('[data-slot-state="src:true:false"]')).not.toBeNull();
});

test("bare boolean multiple shorthand enables multi-selection and updates v-model", async () => {
  render(BareMultipleTree);
  expect(screen.getByRole("tree", { name: "Bare multiple tree" }).getAttribute("aria-multiselectable")).toBe("true");
  item("Source").focus();
  await userEvent.keyboard(" {ArrowDown} ");
  expect(screen.getByTestId("bare-tree-value").textContent).toBe('["src","docs"]');
});
