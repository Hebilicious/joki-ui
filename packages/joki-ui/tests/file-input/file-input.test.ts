import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import {
  JokiFileInputDropzone,
  JokiFileInputItem,
  JokiFileInputItemRemove,
  JokiFileInputList,
  JokiFileInputTrigger,
  formatFileSize,
  relativePath,
} from "../../src/index.js";
import FileInputPlayground from "./fixtures/FileInputPlayground.vue";
import FileInputSsr from "./fixtures/FileInputSsr.vue";

interface TestFileSpec {
  readonly name: string;
  readonly type?: string;
  readonly size?: number;
}

const PNG: TestFileSpec = { name: "a.png", type: "image/png", size: 10 };
const PDF: TestFileSpec = { name: "b.pdf", type: "application/pdf", size: 10 };
const TXT: TestFileSpec = { name: "c.txt", type: "text/plain", size: 10 };
const BIG: TestFileSpec = { name: "big.png", type: "image/png", size: 5000 };
const EMPTY: TestFileSpec = { name: "empty.png", type: "image/png", size: 0 };

function makeFile(spec: TestFileSpec): File {
  return new File(["x".repeat(spec.size ?? 10)], spec.name, { type: spec.type ?? "" });
}

function makeTransfer(files: readonly TestFileSpec[], text?: string): DataTransfer {
  const data = new DataTransfer();
  for (const spec of files) data.items.add(makeFile(spec));
  if (text !== undefined) data.setData("text/plain", text);
  return data;
}

function fireDrag(target: Element, type: string, dataTransfer: DataTransfer): boolean {
  const event = new DragEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    dataTransfer,
  });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function dropFiles(target: Element, files: readonly TestFileSpec[]): boolean {
  const data = makeTransfer(files);
  fireDrag(target, "dragenter", data);
  fireDrag(target, "dragover", data);
  return fireDrag(target, "drop", data);
}

function pasteFiles(target: Element, files: readonly TestFileSpec[], text?: string): boolean {
  const data = makeTransfer(files, text);
  const event = new ClipboardEvent("paste", {
    bubbles: true,
    cancelable: true,
    clipboardData: data,
  });
  Object.defineProperty(event, "clipboardData", { value: data });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function pickFiles(input: HTMLInputElement, files: readonly TestFileSpec[]): void {
  const data = makeTransfer(files);
  input.files = data.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

function accessibleName(el: Element): string {
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    return labelledBy
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
  }
  return el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "";
}

const zone = () => screen.getByRole("group", { name: "Attachments drop zone" });
const pageZone = () => screen.getByRole("group", { name: "Drop anywhere" });
const browse = () => screen.getByRole<HTMLButtonElement>("button", { name: /Browse files/ });
const avatarTrigger = () => screen.getByRole<HTMLButtonElement>("button", { name: "Upload avatar" });
const list = () => screen.getByRole("list", { name: "Attached files" });
const sendButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Send" });
const resetButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Reset" });
const lastAction = () => screen.getByRole("status", { name: "Last action" });
const actionCount = () => screen.getByRole("status", { name: "Actions" });
const submitted = () => screen.getByRole("status", { name: "Submitted" });
const inputIn = (testId: string) => screen.getByTestId(testId).querySelector<HTMLInputElement>('input[type="file"]')!;
const listItems = () => within(list()).queryAllByRole("listitem");
const itemByName = (name: string) => listItems().find((el) => el.textContent?.includes(name));
const removeButton = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name: `Remove ${name}` });

describe("JokiFileInput drops and pastes", () => {
  test("dropped files are reported, with rejected ones listing every reason", async () => {
    render(FileInputPlayground);
    dropFiles(zone(), [PNG, PDF, TXT, BIG, EMPTY]);
    await nextTick();
    expect(lastAction().textContent).toBe(
      "attachments:drop:a.png,b.pdf|c.txt(file-type),big.png(file-too-large),empty.png(file-too-small)",
    );
  });

  test("files over the zone set data-dragging and data-drag-accept on zone and root until dragleave", async () => {
    render(FileInputPlayground);
    const data = makeTransfer([PNG]);
    fireDrag(zone(), "dragenter", data);
    await nextTick();
    expect(zone().hasAttribute("data-dragging")).toBe(true);
    expect(zone().hasAttribute("data-drag-accept")).toBe(true);
    expect(zone().hasAttribute("data-drag-reject")).toBe(false);
    expect(screen.getByTestId("attachments-root").hasAttribute("data-dragging")).toBe(true);
    expect(zone().textContent).toContain("Release to add");

    fireDrag(zone(), "dragleave", data);
    await nextTick();
    expect(zone().hasAttribute("data-dragging")).toBe(false);
    expect(zone().hasAttribute("data-drag-accept")).toBe(false);
    expect(screen.getByTestId("attachments-root").hasAttribute("data-dragging")).toBe(false);
    expect(zone().textContent).toContain("Drop files here");
  });

  test("an unaccepted file type or too many files shows data-drag-reject", async () => {
    render(FileInputPlayground);
    fireDrag(zone(), "dragenter", makeTransfer([PNG, TXT]));
    await nextTick();
    expect(zone().hasAttribute("data-drag-reject")).toBe(true);
    expect(zone().hasAttribute("data-drag-accept")).toBe(false);

    const view = render(FileInputPlayground, { props: { multiple: false } });
    const singleZone = within(view.container).getByRole("group", { name: "Attachments drop zone" });
    fireDrag(singleZone, "dragenter", makeTransfer([PNG, PDF]));
    await nextTick();
    expect(singleZone.hasAttribute("data-drag-reject")).toBe(true);
  });

  test("drag state holds without flicker while crossing the zone's children", async () => {
    render(FileInputPlayground);
    await nextTick();
    const dragLog: string[] = [];
    const el = zone();
    const observer = new MutationObserver(() => {
      dragLog.push(el.hasAttribute("data-dragging") ? "on" : "off");
    });
    observer.observe(el, { attributeFilter: ["data-dragging"] });

    const data = makeTransfer([PNG]);
    const child = browse();
    fireDrag(el, "dragenter", data);
    await nextTick();
    fireDrag(child, "dragenter", data);
    fireDrag(el, "dragleave", data);
    fireDrag(child, "dragover", data);
    await nextTick();
    expect(el.hasAttribute("data-dragging")).toBe(true);

    fireDrag(el, "dragenter", data);
    fireDrag(child, "dragleave", data);
    await nextTick();
    expect(el.hasAttribute("data-dragging")).toBe(true);

    fireDrag(el, "dragleave", data);
    await nextTick();
    expect(el.hasAttribute("data-dragging")).toBe(false);
    observer.disconnect();
    expect(dragLog).toEqual(["on", "off"]);
  });

  test("text drags and page-internal drags are ignored", async () => {
    render(FileInputPlayground);
    const textData = makeTransfer([], "hello");
    fireDrag(zone(), "dragenter", textData);
    fireDrag(zone(), "dragover", textData);
    await nextTick();
    expect(zone().hasAttribute("data-dragging")).toBe(false);
    expect(fireDrag(zone(), "drop", textData)).toBe(false);
    expect(lastAction().textContent).toBe("");

    const before = screen.getByRole("button", { name: "Before" });
    const fileData = makeTransfer([PNG]);
    fireDrag(before, "dragstart", fileData);
    fireDrag(zone(), "dragenter", fileData);
    await nextTick();
    expect(zone().hasAttribute("data-dragging")).toBe(false);

    fireDrag(before, "dragend", fileData);
    fireDrag(zone(), "dragenter", fileData);
    await nextTick();
    expect(zone().hasAttribute("data-dragging")).toBe(true);
  });

  test("maxFiles accepts up to the remaining room and single mode replaces on valid drop", async () => {
    const view = render(FileInputPlayground, { props: { maxFiles: 2 } });
    dropFiles(zone(), [TXT, PNG, { ...PNG, name: "b.png" }, { ...PNG, name: "c.png" }]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:a.png,b.png|c.txt(file-type),c.png(too-many-files)");

    await view.rerender({ maxFiles: 3 });
    dropFiles(zone(), [
      { ...PNG, name: "d.png" },
      { ...PNG, name: "e.png" },
    ]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:d.png|e.png(too-many-files)");
  });

  test("without multiple, first valid file is accepted, a new valid file replaces it, and all-rejected keeps existing", async () => {
    render(FileInputPlayground, { props: { multiple: false } });
    dropFiles(zone(), [PNG, PDF]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:a.png|b.pdf(too-many-files)");

    dropFiles(zone(), [TXT]);
    await nextTick();
    expect(listItems()).toHaveLength(1);
    expect(itemByName("a.png")).toBeTruthy();

    dropFiles(zone(), [PDF]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:b.pdf,-a.png|");
    expect(listItems()).toHaveLength(1);
    expect(itemByName("b.pdf")).toBeTruthy();
  });

  test("custom validate rejects files with custom reason and receives batch accepted", async () => {
    render(FileInputPlayground, {
      props: {
        validate: (file: File, { accepted }: { readonly accepted: readonly File[] }) =>
          accepted.some((prev) => prev.name === file.name) ? "duplicate" : undefined,
      },
    });
    dropFiles(zone(), [PNG, { ...PNG }]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:a.png|a.png(duplicate)");
  });

  test("disabled file input ignores drops, shows data-disabled, disables trigger, and still blocks browser open", async () => {
    render(FileInputPlayground, { props: { disabled: true } });
    const data = makeTransfer([PNG]);
    fireDrag(zone(), "dragenter", data);
    await nextTick();
    expect(zone().hasAttribute("data-dragging")).toBe(false);
    expect(zone().hasAttribute("data-disabled")).toBe(true);
    expect(browse().disabled).toBe(true);
    expect(fireDrag(zone(), "drop", data)).toBe(true);
    expect(lastAction().textContent).toBe("");
  });

  test("files dropped outside the zone are prevented while text drops elsewhere stay unhandled", () => {
    render(FileInputPlayground);
    const before = screen.getByRole("button", { name: "Before" });
    const fileData = makeTransfer([PNG]);
    expect(fireDrag(before, "dragover", fileData)).toBe(true);
    expect(fireDrag(before, "drop", fileData)).toBe(true);
    expect(fireDrag(before, "drop", makeTransfer([], "hello"))).toBe(false);
    expect(lastAction().textContent).toBe("");
  });

  test("pasting files inside the zone or into pasteTarget reports them while ignoring text pastes", async () => {
    render(FileInputPlayground);
    await nextTick();
    browse().focus();
    expect(pasteFiles(browse(), [PNG, TXT])).toBe(true);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:paste:a.png|c.txt(file-type)");

    expect(pasteFiles(browse(), [], "hello")).toBe(false);
    const note = screen.getByRole("textbox", { name: "Note" });
    expect(pasteFiles(note, [PDF])).toBe(true);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:paste:b.pdf|");
    expect(pasteFiles(note, [], "hello")).toBe(false);
  });

  test("page-wide dropzone tracks window drags, takes outside drops, and yields to element zones", async () => {
    render(FileInputPlayground, { props: { pageDropzone: true } });
    const before = screen.getByRole("button", { name: "Before" });
    const data = makeTransfer([PNG, TXT]);

    fireDrag(before, "dragenter", data);
    await nextTick();
    expect(pageZone().hasAttribute("data-dragging")).toBe(true);
    expect(pageZone().textContent).toContain("Drop to attach");

    fireDrag(before, "dragleave", data);
    await nextTick();
    expect(pageZone().hasAttribute("data-dragging")).toBe(false);

    fireDrag(before, "dragenter", data);
    expect(fireDrag(before, "drop", data)).toBe(true);
    await nextTick();
    expect(lastAction().textContent).toBe("page:drop:a.png,c.txt|");
    expect(pageZone().hasAttribute("data-dragging")).toBe(false);

    dropFiles(zone(), [PNG]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:a.png|");
    expect(actionCount().textContent).toBe("2");
    expect(pageZone().hasAttribute("data-dragging")).toBe(false);
  });

  test("dropped folder entries traverse directories, skip system files, and populate relativePath", async () => {
    render(FileInputPlayground);
    const nestedFile = makeFile({ name: "photo.png", type: "image/png", size: 12 });
    const fakeEntry = {
      isFile: false,
      isDirectory: true,
      fullPath: "/trip",
      createReader() {
        let done = false;
        return {
          readEntries(resolve: (entries: unknown[]) => void) {
            if (done) {
              resolve([]);
              return;
            }
            done = true;
            resolve([
              {
                isFile: true,
                isDirectory: false,
                fullPath: "/trip/.DS_Store",
                file: (res: (f: File) => void) => res(makeFile({ name: ".DS_Store", type: "", size: 4 })),
              },
              {
                isFile: true,
                isDirectory: false,
                fullPath: "/trip/photo.png",
                file: (res: (f: File) => void) => res(nestedFile),
              },
            ]);
          },
        };
      },
    };
    const fakeDataTransfer = {
      types: ["Files"],
      files: [],
      items: [
        {
          kind: "file",
          type: "image/png",
          webkitGetAsEntry: () => fakeEntry,
          getAsFile: () => nestedFile,
        },
      ],
    };
    const event = new DragEvent("drop", { bubbles: true, cancelable: true, composed: true });
    Object.defineProperty(event, "dataTransfer", { value: fakeDataTransfer });
    zone().dispatchEvent(event);

    await waitFor(() => expect(lastAction().textContent).toBe("attachments:drop:photo.png|"));
    expect(relativePath(nestedFile)).toBe("trip/photo.png");
  });

  test("async folder drop settling after a form reset or disable cycle is ignored", async () => {
    render(FileInputPlayground);
    const lateFile = makeFile({ name: "late.png", type: "image/png", size: 12 });
    let resolveRead: ((entries: unknown[]) => void) | undefined;
    const fakeEntry = {
      isFile: false,
      isDirectory: true,
      fullPath: "/slow",
      createReader() {
        let called = false;
        return {
          readEntries(resolve: (entries: unknown[]) => void) {
            if (called) {
              resolve([]);
              return;
            }
            called = true;
            resolveRead = resolve;
          },
        };
      },
    };
    const event = new DragEvent("drop", { bubbles: true, cancelable: true, composed: true });
    Object.defineProperty(event, "dataTransfer", {
      value: {
        types: ["Files"],
        files: [],
        items: [{ kind: "file", type: "image/png", webkitGetAsEntry: () => fakeEntry, getAsFile: () => lateFile }],
      },
    });
    zone().dispatchEvent(event);

    await userEvent.click(resetButton());
    resolveRead?.([
      {
        isFile: true,
        isDirectory: false,
        fullPath: "/slow/late.png",
        file: (res: (f: File) => void) => res(lateFile),
      },
    ]);
    await nextTick();
    await nextTick();
    expect(listItems()).toHaveLength(0);
    expect(lastAction().textContent).toBe("");
  });
});

describe("JokiFileInput picker, hidden input, forms and JokiField", () => {
  test("trigger clicks the hidden input, picker reports chosen/rejected files, and unnamed input empties itself", async () => {
    render(FileInputPlayground);
    const avatarInput = inputIn("avatar-root");
    const clickSpy = vi.spyOn(avatarInput, "click").mockImplementation(() => {});

    await userEvent.click(avatarTrigger());
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();

    pickFiles(avatarInput, [PNG]);
    await nextTick();
    expect(lastAction().textContent).toBe("avatar:picker:a.png|");
    expect(avatarInput.files?.length).toBe(0);

    pickFiles(avatarInput, [TXT]);
    await nextTick();
    expect(lastAction().textContent).toBe("avatar:picker:|c.txt(file-type)");
  });

  test("hidden inputs carry accept, capture, multiple, directory, tabindex=-1 and aria-hidden=true", () => {
    render(FileInputPlayground);
    const avatarInput = inputIn("avatar-root");
    expect([avatarInput.type, avatarInput.accept, avatarInput.getAttribute("capture"), avatarInput.multiple]).toEqual([
      "file",
      "image/*",
      "user",
      false,
    ]);
    expect([avatarInput.tabIndex, avatarInput.getAttribute("aria-hidden")]).toEqual([-1, "true"]);

    const folderInput = inputIn("folder-root");
    expect([folderInput.hasAttribute("webkitdirectory"), folderInput.multiple]).toEqual([true, true]);

    const attachInput = inputIn("attachments-root");
    expect([attachInput.accept, attachInput.multiple]).toEqual(["image/*,.pdf", true]);
  });

  test("multiple joins picker choices with previously dropped files and submits only accepted files", async () => {
    render(FileInputPlayground);
    dropFiles(zone(), [PNG]);
    pickFiles(inputIn("attachments-root"), [PDF, TXT]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:picker:b.pdf|c.txt(file-type)");

    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=a.png&attachments=b.pdf&note=");
  });

  test("empty named input submits an empty file, cancel keeps files out, and form reset clears files", async () => {
    render(FileInputPlayground);
    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=&note=");

    dropFiles(zone(), [PNG]);
    await nextTick();
    expect(listItems()).toHaveLength(1);
    await userEvent.click(resetButton());
    await waitFor(() => expect(listItems()).toHaveLength(0));
    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=&note=");
  });

  test("canceling valueChange keeps state, list, and form unchanged", async () => {
    render(FileInputPlayground, { props: { cancelChanges: true } });
    dropFiles(zone(), [PNG]);
    await nextTick();
    expect(lastAction().textContent).toBe("attachments:drop:a.png|");
    expect(listItems()).toHaveLength(0);
    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=&note=");
  });

  test("required file input inside JokiField blocks submit, shows error, focuses trigger, and clears when valid", async () => {
    render(FileInputPlayground, { props: { required: true } });
    await userEvent.click(sendButton());
    await waitFor(() => expect(screen.getByTestId("field-error").textContent).toBe("Add at least one file."));
    expect(submitted().textContent).toBe("");
    expect(document.activeElement).toBe(browse());

    dropFiles(zone(), [PNG]);
    await waitFor(() => expect(screen.queryByTestId("field-error")).toBeNull());
    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=a.png&note=");
  });

  test("JokiField label + button text name the trigger, description describes it, label click opens picker, and field/fieldset disabled propagate", async () => {
    const view = render(FileInputPlayground);
    await waitFor(() => expect(accessibleName(browse())).toBe("Attachments Browse files"));
    expect(describedText(browse())).toBe("Images or PDFs, up to 1 KB.");

    const attachInput = inputIn("attachments-root");
    const clickSpy = vi.spyOn(attachInput, "click").mockImplementation(() => {});
    await userEvent.click(screen.getByText("Attachments"));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();

    await view.rerender({ fieldDisabled: true });
    await waitFor(() => expect(browse().disabled).toBe(true));
    expect(zone().hasAttribute("data-disabled")).toBe(true);

    await view.rerender({ fieldDisabled: false, fieldsetDisabled: true });
    await waitFor(() => expect(browse().disabled).toBe(true));
    expect(zone().hasAttribute("data-disabled")).toBe(true);
  });

  test("JokiField validity updates even if a custom announcement throws", async () => {
    render(FileInputPlayground, {
      props: {
        required: true,
        announcement: () => {
          throw new Error("announcement failed");
        },
      },
    });
    await userEvent.click(sendButton());
    await waitFor(() => expect(screen.getByTestId("field-error")).toBeTruthy());

    await userEvent.click(screen.getByRole("button", { name: "Add imperative" }));
    expect(lastAction().textContent).toBe("caught-announcement-error");
    await waitFor(() => expect(screen.queryByTestId("field-error")).toBeNull());
  });
});

describe("JokiFileInput list, keyboard, removal, controlled mode and announcements", () => {
  test("items render in order, remove buttons are named and out of tab order, and clicking removes the file", async () => {
    render(FileInputPlayground);
    dropFiles(zone(), [PNG, TXT, PDF]);
    await nextTick();
    expect(listItems()).toHaveLength(2);
    expect(listItems().map((el) => el.textContent?.replace("×", "").trim())).toEqual(["a.png", "b.pdf"]);
    expect(removeButton("a.png").tabIndex).toBe(-1);

    await userEvent.click(removeButton("a.png"));
    await nextTick();
    expect(itemByName("a.png")).toBeUndefined();
    expect(lastAction().textContent).toBe("attachments:remove-press:-a.png|");

    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=b.pdf&note=");
  });

  test("roving focus uses one tab stop, arrow/Home/End move between items, and Backspace/Delete remove with focus transfer", async () => {
    render(FileInputPlayground);
    dropFiles(zone(), [PNG, PDF, { ...PNG, name: "c.png" }]);
    await nextTick();

    browse().focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(itemByName("a.png"));

    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(itemByName("b.pdf"));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(itemByName("c.png"));
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(itemByName("a.png"));
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(itemByName("c.png"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(itemByName("b.pdf"));

    await userEvent.tab();
    expect(document.activeElement).not.toBe(itemByName("b.pdf"));
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(itemByName("b.pdf"));

    await userEvent.keyboard("{Home}{Backspace}");
    await waitFor(() => expect(itemByName("a.png")).toBeUndefined());
    expect(document.activeElement).toBe(itemByName("b.pdf"));

    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(itemByName("b.pdf")).toBeUndefined());
    expect(document.activeElement).toBe(itemByName("c.png"));

    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(listItems()).toHaveLength(0));
    expect(document.activeElement).toBe(browse());
  });

  test("announcements report accepted files and removals politely", async () => {
    render(FileInputPlayground);
    const announcer = () => document.querySelector<HTMLElement>('[aria-live="polite"]:not(output)');

    dropFiles(zone(), [PNG]);
    await waitFor(() => expect(announcer()?.textContent).toBe("1 file accepted."));

    await userEvent.click(removeButton("a.png"));
    await waitFor(() => expect(announcer()?.textContent).toBe("a.png removed."));
  });

  test("controlled file input tracks bound value and keeps item + focus when removal is ignored", async () => {
    render(FileInputPlayground, { props: { controlled: true } });
    dropFiles(zone(), [PNG, PDF]);
    await nextTick();
    expect(listItems()).toHaveLength(2);
    await userEvent.click(removeButton("b.pdf"));
    await nextTick();
    expect(itemByName("b.pdf")).toBeUndefined();
    await userEvent.click(sendButton());
    expect(submitted().textContent).toBe("attachments=a.png&note=");

    const view2 = render(FileInputPlayground, { props: { controlled: true, ignoreRemovals: true } });
    const zone2 = within(view2.container).getByRole("group", { name: "Attachments drop zone" });
    dropFiles(zone2, [PNG, PDF]);
    await nextTick();
    const firstItem = within(view2.container).getAllByRole("listitem")[0]!;
    firstItem.focus();
    await userEvent.keyboard("{Delete}");
    await nextTick();
    expect(within(view2.container).getAllByRole("listitem")).toHaveLength(2);
    expect(document.activeElement).toBe(firstItem);
  });

  test("parts throw a helpful error when used outside JokiFileInput", () => {
    expect(() => render(JokiFileInputTrigger)).toThrow("<JokiFileInputTrigger> must be used inside <JokiFileInput>");
    expect(() => render(JokiFileInputDropzone)).toThrow("<JokiFileInputDropzone> must be used inside <JokiFileInput>");
    expect(() => render(JokiFileInputList)).toThrow("<JokiFileInputList> must be used inside <JokiFileInput>");
    expect(() => render(JokiFileInputItem, { props: { file: makeFile(PNG) } })).toThrow(
      "<JokiFileInputItem> must be used inside <JokiFileInput>",
    );
    expect(() => render(JokiFileInputItemRemove)).toThrow(
      "<JokiFileInputItemRemove> must be used inside <JokiFileInput>",
    );
  });

  test("formatFileSize and relativePath format sizes and fallback names", () => {
    expect(formatFileSize(1536, "en-US")).toBe("1.5 kB");
    expect(formatFileSize(70, "en-US")).toBe("70 bytes");
    expect(relativePath(makeFile(PNG))).toBe("a.png");
  });
});

describe("JokiFileInput SSR and hydration", () => {
  test("server markup has a named file input that participates in form validation before hydration, and hydrates without mismatches", async () => {
    const html = await renderToHtml("./fixtures/FileInputSsr.vue", { required: true });
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);
    try {
      const preInput = host.querySelector<HTMLInputElement>('input[type="file"][name="attachments"]')!;
      expect(preInput).not.toBeNull();
      expect(preInput.accept).toBe("image/*,.pdf");
      expect(preInput.multiple).toBe(true);
      expect(preInput.required).toBe(true);
      expect(preInput.form?.checkValidity()).toBe(false);
    } finally {
      host.remove();
    }

    const hydrated = await hydrate(FileInputSsr, { html, props: { required: true } });
    const hydratedZone = within(hydrated.container).getByRole("group", { name: "Attachments drop zone" });
    dropFiles(hydratedZone, [PNG]);
    await waitFor(() => expect(within(hydrated.container).getAllByRole("listitem")).toHaveLength(1));
    const hydratedInput = hydrated.container.querySelector<HTMLInputElement>('input[type="file"][name="attachments"]')!;
    expect(hydratedInput.form?.checkValidity()).toBe(true);
  });
});
