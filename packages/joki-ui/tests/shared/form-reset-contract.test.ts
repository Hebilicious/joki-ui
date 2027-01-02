import { render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import FormResetContractHarness, {
  type FormResetControlName,
} from "./fixtures/FormResetContractHarness.vue";

interface ResetCase {
  readonly control: FormResetControlName;
  readonly defaultTarget: unknown;
  readonly initialTarget: unknown;
  readonly mutatedValue: unknown;
}

const CASES: readonly ResetCase[] = [
  { control: "checkbox", defaultTarget: true, initialTarget: true, mutatedValue: false },
  { control: "switch", defaultTarget: true, initialTarget: true, mutatedValue: false },
  { control: "checkbox-group", defaultTarget: ["a"], initialTarget: ["b"], mutatedValue: ["c"] },
  { control: "radio-group", defaultTarget: "a", initialTarget: "b", mutatedValue: "c" },
  { control: "segmented-control", defaultTarget: "a", initialTarget: "b", mutatedValue: "c" },
  { control: "listbox", defaultTarget: "a", initialTarget: "b", mutatedValue: "c" },
  { control: "number-input", defaultTarget: 10, initialTarget: 20, mutatedValue: 30 },
  { control: "slider", defaultTarget: 10, initialTarget: 20, mutatedValue: 30 },
  { control: "otp-input", defaultTarget: "1111", initialTarget: "2222", mutatedValue: "3333" },
  { control: "color-picker", defaultTarget: "#ff0000", initialTarget: "#00ff00", mutatedValue: "#0000ff" },
  { control: "date-input", defaultTarget: "2026-01-10", initialTarget: "2026-02-20", mutatedValue: "2026-03-30" },
  { control: "time-input", defaultTarget: "08:15", initialTarget: "10:30", mutatedValue: "14:45" },
  { control: "date-picker", defaultTarget: "2026-01-10", initialTarget: "2026-02-20", mutatedValue: "2026-03-30" },
  { control: "token-input", defaultTarget: ["alpha"], initialTarget: ["beta"], mutatedValue: ["gamma"] },
  { control: "input", defaultTarget: "alpha", initialTarget: "beta", mutatedValue: "gamma" },
  { control: "password-input", defaultTarget: "alpha", initialTarget: "beta", mutatedValue: "gamma" },
  { control: "autocomplete", defaultTarget: "alpha", initialTarget: "beta", mutatedValue: "gamma" },
  { control: "textarea", defaultTarget: "alpha", initialTarget: "beta", mutatedValue: "gamma" },
  { control: "select", defaultTarget: "a", initialTarget: "b", mutatedValue: "c" },
  { control: "combobox", defaultTarget: "a", initialTarget: "b", mutatedValue: "c" },
  { control: "rating", defaultTarget: 2, initialTarget: 3, mutatedValue: 4 },
];

describe("universal form-reset contract across all 21 form controls", () => {
  test.each(CASES)(
    "$control resets to default* (when defined), else initial modelValue, always via cancelable valueChange -> update:modelValue",
    async ({ control, defaultTarget, initialTarget, mutatedValue }) => {
      const withDefault = render(FormResetContractHarness, {
        props: { control, withDefault: true, cancelReset: false },
      });
      await userEvent.click(screen.getByTestId("mutate"));
      await nextTick();
      expect(JSON.parse(screen.getByTestId("value").textContent ?? "")).toEqual(mutatedValue);

      await userEvent.click(screen.getByTestId("reset"));
      await waitFor(() => {
        expect(JSON.parse(screen.getByTestId("value").textContent ?? "")).toEqual(defaultTarget);
      });
      expect(JSON.parse(screen.getByTestId("events").textContent ?? "")).toEqual([
        "valueChange",
        "update:modelValue",
      ]);
      withDefault.unmount();

      const withoutDefault = render(FormResetContractHarness, {
        props: { control, withDefault: false, cancelReset: false },
      });
      await userEvent.click(screen.getByTestId("mutate"));
      await nextTick();
      expect(JSON.parse(screen.getByTestId("value").textContent ?? "")).toEqual(mutatedValue);

      await userEvent.click(screen.getByTestId("reset"));
      await waitFor(() => {
        expect(JSON.parse(screen.getByTestId("value").textContent ?? "")).toEqual(initialTarget);
      });
      expect(JSON.parse(screen.getByTestId("events").textContent ?? "")).toEqual([
        "valueChange",
        "update:modelValue",
      ]);
      withoutDefault.unmount();

      const canceled = render(FormResetContractHarness, {
        props: { control, withDefault: true, cancelReset: true },
      });
      await userEvent.click(screen.getByTestId("mutate"));
      await nextTick();
      await userEvent.click(screen.getByTestId("reset"));
      await waitFor(() => {
        expect(JSON.parse(screen.getByTestId("events").textContent ?? "")).toEqual(["valueChange"]);
      });
      await nextTick();
      expect(JSON.parse(screen.getByTestId("value").textContent ?? "")).toEqual(mutatedValue);
      expect(JSON.parse(screen.getByTestId("events").textContent ?? "")).toEqual(["valueChange"]);
      canceled.unmount();
    },
  );

  test("SSR renders live controlled checked state on hidden submission inputs even when default* differs", async () => {
    const checkSwitchHtml = await renderToHtml("./fixtures/FormResetContractHarness.vue", {
      control: "switch",
      withDefault: true,
    });
    const switchDoc = new DOMParser().parseFromString(checkSwitchHtml, "text/html");
    expect(switchDoc.querySelector('[role="switch"]')?.getAttribute("aria-checked")).toBe("false");
    expect(switchDoc.querySelector('input[type="checkbox"]')?.hasAttribute("checked")).toBe(false);

    const radioHtml = await renderToHtml("./fixtures/FormResetContractHarness.vue", {
      control: "radio-group",
      withDefault: true,
    });
    const radioDoc = new DOMParser().parseFromString(radioHtml, "text/html");
    const checkedRadios = [...radioDoc.querySelectorAll<HTMLInputElement>("input[checked]")].map(
      (el) => el.value,
    );
    expect(checkedRadios).toEqual(["b"]);

    const ratingHtml = await renderToHtml("./fixtures/FormResetContractHarness.vue", {
      control: "rating",
      withDefault: true,
    });
    const ratingDoc = new DOMParser().parseFromString(ratingHtml, "text/html");
    const checkedRating = [...ratingDoc.querySelectorAll<HTMLInputElement>("input[checked]")].map(
      (el) => el.value,
    );
    expect(checkedRating).toEqual(["3"]);
  });

  test("canceling a JokiDatePicker reset preserves the user's in-progress input draft", async () => {
    render(FormResetContractHarness, {
      props: { control: "date-picker", withDefault: true, cancelReset: true },
    });
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Pick date" });
    await userEvent.clear(input);
    await userEvent.type(input, "03/30");
    screen.getByTestId<HTMLFormElement>("reset-form").reset();
    await waitFor(() => {
      expect(JSON.parse(screen.getByTestId("events").textContent ?? "")).toEqual(["valueChange"]);
    });
    await nextTick();
    expect(input.value).toBe("03/30");
    expect(JSON.parse(screen.getByTestId("value").textContent ?? "")).toBe("2026-02-20");
  });
});
