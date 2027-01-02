import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { reactive, ref } from "vue";
import {
  JokiDateInput,
  JokiPagination,
  JokiTimeInput,
  createCalendarController,
  createCarouselController,
  createColorPickerController,
  createDateInputController,
  createDatePickerController,
  createFileInputController,
  createListboxController,
  createOtpInputController,
  createPaginationController,
  createPasswordInputController,
  createResizableController,
  createScrollAreaController,
  createStepperController,
  createTimeInputController,
  createTokenInputController,
  type DateInputController,
  type TimeInputController,
} from "../../src/index.ts";
import ControllersAndFocusHarness from "./fixtures/ControllersAndFocusHarness.vue";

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
  test("all 15 controllers expose zero internal symbol properties", () => {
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
      createStepperController(),
      createPaginationController(),
      createScrollAreaController(),
      createPasswordInputController(),
      createFileInputController(),
      createListboxController(),
    ];
    for (const controller of controllers) {
      expect(Object.getOwnPropertySymbols(controller)).toEqual([]);
    }
  });

  test("detached CalendarController and DatePickerController return null from getMonth()", () => {
    expect(createCalendarController().getMonth()).toBeNull();
    expect(createDatePickerController().getMonth()).toBeNull();
  });

  test("new controllers return safe detached defaults before mount", () => {
    const stepper = createStepperController();
    expect(stepper.getValue()).toBeNull();
    expect(stepper.setValue("a")).toBe(false);
    expect(stepper.next()).toBe(false);
    expect(stepper.previous()).toBe(false);
    stepper.focus();

    const pagination = createPaginationController();
    expect(pagination.getPage()).toBe(1);
    expect(pagination.getPageCount()).toBe(0);
    expect(pagination.setPage(2)).toBe(false);
    expect(pagination.next()).toBe(false);
    expect(pagination.previous()).toBe(false);
    expect(pagination.first()).toBe(false);
    expect(pagination.last()).toBe(false);

    const scrollArea = createScrollAreaController();
    expect(scrollArea.isAtEnd()).toBe(false);
    expect(scrollArea.isAtStart()).toBe(false);
    expect(scrollArea.isSticking()).toBe(false);
    scrollArea.scrollToEnd();
    scrollArea.scrollToStart();

    const password = createPasswordInputController();
    expect(password.getValue()).toBe("");
    expect(password.setValue("x")).toBe(false);
    expect(password.clear()).toBe(false);
    expect(password.isVisible()).toBe(false);
    expect(password.setVisible(true)).toBe(false);
    expect(password.toggleVisible()).toBe(false);
    password.focus();

    const fileInput = createFileInputController();
    expect(fileInput.getValue()).toEqual([]);
    expect(fileInput.setValue([])).toBe(false);
    expect(fileInput.addFiles([])).toBe(false);
    expect(fileInput.removeFile(new File(["a"], "a.txt"))).toBe(false);
    expect(fileInput.clear()).toBe(false);
    expect(fileInput.open()).toBe(false);
    expect(fileInput.isDragging()).toBe(false);
    fileInput.focus();

    const listbox = createListboxController();
    expect(listbox.clear()).toBe(false);
    expect(listbox.selectAll()).toBe(false);
    listbox.focus();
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

  test("Stepper, Pagination, ScrollArea, PasswordInput, FileInput, and Listbox controllers drive mounted components and detach on unmount", async () => {
    const controllers = reactive({
      stepper: createStepperController(),
      pagination: createPaginationController(),
      scrollArea: createScrollAreaController(),
      password: createPasswordInputController(),
      file: createFileInputController(),
      listbox: createListboxController(),
    });

    const view = render(ControllersAndFocusHarness, {
      props: {
        stepperController: controllers.stepper,
        paginationController: controllers.pagination,
        scrollAreaController: controllers.scrollArea,
        passwordController: controllers.password,
        fileController: controllers.file,
        listboxController: controllers.listbox,
      },
    });

    expect(controllers.stepper.getValue()).toBe("a");
    expect(controllers.stepper.next()).toBe(true);
    expect(controllers.stepper.getValue()).toBe("b");
    expect(controllers.stepper.setValue("c")).toBe(true);
    expect(controllers.stepper.getValue()).toBe("c");
    expect(controllers.stepper.previous()).toBe(true);
    expect(controllers.stepper.getValue()).toBe("b");
    controllers.stepper.focus();
    expect(document.activeElement).toBe(screen.getByTestId("stepper-trigger-b"));

    expect(controllers.pagination.getPage()).toBe(1);
    expect(controllers.pagination.getPageCount()).toBe(5);
    expect(controllers.pagination.next()).toBe(true);
    expect(controllers.pagination.getPage()).toBe(2);
    expect(controllers.pagination.last()).toBe(true);
    expect(controllers.pagination.getPage()).toBe(5);
    expect(controllers.pagination.previous()).toBe(true);
    expect(controllers.pagination.getPage()).toBe(4);
    expect(controllers.pagination.setPage(3)).toBe(true);
    expect(controllers.pagination.getPage()).toBe(3);
    expect(controllers.pagination.first()).toBe(true);
    expect(controllers.pagination.getPage()).toBe(1);

    const viewport = screen.getByTestId("scroll-viewport");
    await waitFor(() => expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight));
    controllers.scrollArea.scrollToEnd({ behavior: "instant" });
    await waitFor(() => expect(controllers.scrollArea.isAtEnd()).toBe(true));
    controllers.scrollArea.scrollToStart({ behavior: "instant" });
    await waitFor(() => expect(controllers.scrollArea.isAtStart()).toBe(true));
    expect(controllers.scrollArea.isSticking()).toBe(false);

    expect(controllers.password.getValue()).toBe("init");
    expect(controllers.password.setValue("secret")).toBe(true);
    expect(controllers.password.getValue()).toBe("secret");
    expect(controllers.password.isVisible()).toBe(false);
    expect(controllers.password.setVisible(true)).toBe(true);
    expect(controllers.password.isVisible()).toBe(true);
    expect(controllers.password.toggleVisible()).toBe(true);
    expect(controllers.password.isVisible()).toBe(false);
    expect(controllers.password.clear()).toBe(true);
    expect(controllers.password.getValue()).toBe("");
    controllers.password.focus();
    expect(document.activeElement).toBe(screen.getByTestId("password-control"));

    const fileA = new File(["alpha"], "a.txt", { type: "text/plain" });
    const fileB = new File(["beta"], "b.txt", { type: "text/plain" });
    expect(controllers.file.setValue([fileA])).toBe(true);
    expect(controllers.file.getValue()).toEqual([fileA]);
    expect(controllers.file.addFiles([fileB])).toBe(true);
    expect(controllers.file.getValue()).toEqual([fileA, fileB]);
    expect(controllers.file.removeFile(fileA)).toBe(true);
    expect(controllers.file.getValue()).toEqual([fileB]);
    expect(controllers.file.clear()).toBe(true);
    expect(controllers.file.getValue()).toEqual([]);
    expect(controllers.file.isDragging()).toBe(false);
    controllers.file.focus();
    expect(document.activeElement).toBe(screen.getByTestId("file-trigger"));

    expect(controllers.listbox.selectAll()).toBe(true);
    await waitFor(() => {
      expect(screen.getByTestId("listbox-opt-one").getAttribute("aria-selected")).toBe("true");
      expect(screen.getByTestId("listbox-opt-two").getAttribute("aria-selected")).toBe("true");
    });
    expect(controllers.listbox.clear()).toBe(true);
    await waitFor(() => {
      expect(screen.getByTestId("listbox-opt-one").getAttribute("aria-selected")).toBe("false");
    });
    controllers.listbox.focus();
    expect(document.activeElement).toBe(screen.getByTestId("listbox-opt-one"));

    view.unmount();

    expect(controllers.stepper.getValue()).toBeNull();
    expect(controllers.stepper.next()).toBe(false);
    expect(controllers.stepper.setValue("a")).toBe(false);
    expect(controllers.pagination.getPageCount()).toBe(0);
    expect(controllers.pagination.next()).toBe(false);
    expect(controllers.pagination.setPage(2)).toBe(false);
    expect(controllers.scrollArea.isAtEnd()).toBe(false);
    expect(controllers.scrollArea.isAtStart()).toBe(false);
    expect(controllers.scrollArea.isSticking()).toBe(false);
    controllers.scrollArea.scrollToEnd();
    controllers.scrollArea.scrollToStart();
    expect(controllers.password.getValue()).toBe("");
    expect(controllers.password.setValue("after-unmount")).toBe(false);
    expect(controllers.password.toggleVisible()).toBe(false);
    expect(controllers.file.getValue()).toEqual([]);
    expect(controllers.file.setValue([fileA])).toBe(false);
    expect(controllers.file.addFiles([fileB])).toBe(false);
    expect(controllers.listbox.selectAll()).toBe(false);
    expect(controllers.listbox.clear()).toBe(false);
  });

  test("stale controller cleanup does not detach a newer mounted owner", () => {
    const controller = createPaginationController();
    const firstView = render(JokiPagination, { props: { controller, defaultPage: 1, pageCount: 3 } });
    expect(controller.getPageCount()).toBe(3);

    const secondView = render(JokiPagination, { props: { controller, defaultPage: 2, pageCount: 9 } });
    expect(controller.getPage()).toBe(2);
    expect(controller.getPageCount()).toBe(9);

    firstView.unmount();
    expect(controller.getPage()).toBe(2);
    expect(controller.getPageCount()).toBe(9);
    expect(controller.next()).toBe(true);
    expect(controller.getPage()).toBe(3);

    secondView.unmount();
    expect(controller.getPageCount()).toBe(0);
    expect(controller.next()).toBe(false);
  });

  test("JokiSelect, JokiTabs, JokiAccordion, JokiTree, and JokiCommand expose focus()", async () => {
    const view = render(ControllersAndFocusHarness);

    await userEvent.click(screen.getByTestId("focus-select"));
    expect(document.activeElement).toBe(screen.getByTestId("select-trigger"));

    await userEvent.click(screen.getByTestId("focus-tabs"));
    expect(document.activeElement).toBe(screen.getByTestId("tab-two"));

    await userEvent.click(screen.getByTestId("focus-accordion"));
    expect(document.activeElement).toBe(screen.getByTestId("acc-trigger-first"));

    await view.rerender({ accordionFirstDisabled: true });
    await userEvent.click(screen.getByTestId("focus-accordion"));
    expect(document.activeElement).toBe(screen.getByTestId("acc-trigger-second"));

    await view.rerender({ accordionFirstDisabled: true, accordionSecondDisabled: true });
    await userEvent.click(screen.getByTestId("focus-accordion"));
    expect(document.activeElement).toBe(screen.getByTestId("focus-accordion"));

    await userEvent.click(screen.getByTestId("focus-tree"));
    expect(document.activeElement).toBe(screen.getByRole("treeitem", { name: "docs" }));

    await userEvent.click(screen.getByTestId("focus-command"));
    expect(document.activeElement).toBe(screen.getByTestId("command-input"));

    await view.rerender({ accordionDisabled: true, accordionFirstDisabled: false, accordionSecondDisabled: false });
    await userEvent.click(screen.getByTestId("focus-accordion"));
    expect(document.activeElement).toBe(screen.getByTestId("focus-accordion"));

    view.unmount();
  });
});
