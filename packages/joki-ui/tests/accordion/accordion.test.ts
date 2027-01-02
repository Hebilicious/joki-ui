import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { expect, test } from "vite-plus/test";
import {
  JokiAccordion,
  JokiAccordionPanel,
  JokiAccordionTrigger,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import CrossWiredAccordion from "./fixtures/CrossWiredAccordion.vue";
import Questions from "./fixtures/Questions.vue";

const header = (name: string) => screen.getByText(name, { selector: "summary" });
const item = (name: string) => header(name).parentElement as HTMLDetailsElement;
const reports = (values: string) =>
  waitFor(() => expect(screen.getByRole("status").textContent).toBe(values));

test("native single selection follows the model and allows closing", async () => {
  render(Questions);
  expect(item("Shipping").name).toBeTruthy();
  expect(item("Returns").name).toBe(item("Shipping").name);
  await userEvent.click(screen.getByRole("button", { name: "Show returns" }));
  expect(item("Returns").open).toBe(true);
  expect(item("Shipping").open).toBe(false);
  await userEvent.click(header("Returns"));
  await reports("");
});

test("multiple items open and close independently", async () => {
  render(Questions, { props: { multiple: true } });
  expect(item("Shipping").hasAttribute("name")).toBe(false);
  await userEvent.click(header("Returns"));
  await reports("Shipping,Returns");
  await userEvent.click(header("Shipping"));
  await reports("Returns");
});

test("a locked trigger stays open but another can replace it", async () => {
  render(Questions, { props: { collapsible: false } });
  expect(header("Shipping").getAttribute("aria-disabled")).toBe("true");
  await userEvent.click(header("Shipping"));
  expect(item("Shipping").open).toBe(true);
  await userEvent.click(header("Returns"));
  await reports("Returns");
  expect(header("Returns").getAttribute("aria-disabled")).toBe("true");
  expect(item("Shipping").open).toBe(false);
});

test.each([true, false])(
  "disabled headers retain focus without opening (group disabled %s)",
  async (disabled) => {
    render(Questions, { props: { disabled } });
    const name = disabled ? "Returns" : "Fees";
    await userEvent.click(header(name));
    await userEvent.keyboard("{Enter}{ArrowUp}");
    expect(document.activeElement).toBe(header(name));
    expect(item(name).open).toBe(false);
  },
);
test("passes the accordion pattern", async () => {
  await checkPatternInBothDirections("accordion", async (container) => {
    render(Questions, { container });
  });
});

test("JokiAccordionTrigger and JokiAccordionPanel require JokiAccordionItem and cannot cross-wire with JokiCollapsible", () => {
  expect(() => render(JokiAccordionTrigger)).toThrow(
    "<JokiAccordionTrigger> must be used inside <JokiAccordionItem>",
  );
  expect(() => render(JokiAccordionPanel)).toThrow(
    "<JokiAccordionPanel> must be used inside <JokiAccordionItem>",
  );
  expect(() => render(CrossWiredAccordion, { props: { mode: "trigger-in-collapsible" } })).toThrow(
    "<JokiAccordionTrigger> must be used inside <JokiAccordionItem>",
  );
  expect(() => render(CrossWiredAccordion, { props: { mode: "panel-in-collapsible" } })).toThrow(
    "<JokiAccordionPanel> must be used inside <JokiAccordionItem>",
  );
  expect(() => render(CrossWiredAccordion, { props: { mode: "collapsible-trigger-in-accordion" } })).toThrow(
    "<JokiCollapsibleTrigger> must be used inside <JokiCollapsible>",
  );

  const view = render(JokiAccordion, { props: { as: "section" } });
  expect(view.container.querySelector("section")).not.toBeNull();
});
