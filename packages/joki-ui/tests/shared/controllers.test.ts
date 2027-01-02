import { render } from "@joki-ui/vapor-testing";
import { describe, expect, test } from "vite-plus/test";
import { reactive, ref } from "vue";
import {
  JokiDateInput,
  JokiTimeInput,
  createCalendarController,
  createCarouselController,
  createColorPickerController,
  createDateInputController,
  createDatePickerController,
  createOtpInputController,
  createResizableController,
  createTimeInputController,
  createTokenInputController,
  type DateInputController,
  type TimeInputController,
} from "../../src/index.ts";

type DateInputProps = InstanceType<typeof JokiDateInput>["$props"];
type TimeInputProps = InstanceType<typeof JokiTimeInput>["$props"];

function assertNominalControllerProps(dateController: DateInputController, timeController: TimeInputController): void {
  const validDateProps: DateInputProps = { controller: dateController };
  const validTimeProps: TimeInputProps = { controller: timeController };
  // @ts-expect-error DateInputController is not assignable to JokiTimeInput's controller prop
  const invalidTimeProps: TimeInputProps = { controller: dateController };
  // @ts-expect-error TimeInputController is not assignable to JokiDateInput's controller prop
  const invalidDateProps: DateInputProps = { controller: timeController };
  void [validDateProps, validTimeProps, invalidTimeProps, invalidDateProps];
}
void assertNominalControllerProps;

describe("controller API contracts", () => {
  test("all 9 controllers expose zero internal symbol properties", () => {
    const controllers = [
      createCalendarController(),
      createDatePickerController(),
      createDateInputController(),
      createTimeInputController(),
      createCarouselController(),
      createResizableController(),
      createTokenInputController(),
      createColorPickerController(),
      createOtpInputController(),
    ];
    for (const controller of controllers) {
      expect(Object.getOwnPropertySymbols(controller)).toEqual([]);
    }
  });

  test("detached CalendarController and DatePickerController return null from getMonth()", () => {
    expect(createCalendarController().getMonth()).toBeNull();
    expect(createDatePickerController().getMonth()).toBeNull();
  });

  test("controllers stored in Vue reactive() or ref() still attach to mounted components", () => {
    const state = reactive({ date: createDateInputController() });
    const timeRef = ref(createTimeInputController());

    const dateView = render(JokiDateInput, {
      props: { controller: state.date, defaultValue: "2026-05-10" },
    });
    expect(state.date.getValue()).toBe("2026-05-10");
    dateView.unmount();

    const timeView = render(JokiTimeInput, {
      props: { controller: timeRef.value, defaultValue: "09:30" },
    });
    expect(timeRef.value.getValue()).toBe("09:30");
    timeView.unmount();
  });
});
