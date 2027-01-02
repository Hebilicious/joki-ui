/* Opens a server-rendered JokiDialog from a page's inline script, before the app has loaded, the way vaporpress opens
   its search (Hebilicious/acidcat, vaporpress/src/behaviors/dialog.ts). The dialog is opened with `showModal()` and
   nothing else: JokiDialog adopts an open <dialog> on hydration, with the focus, the caret and the text typed so far,
   and follows one that this script opens after hydration. */
import { installOncePerDocument } from "./once-per-document.js";

export interface DialogInput {
  /** The selector of the controls whose click opens the dialog, such as a search button. */
  readonly control: string;
  /** The selector of the <dialog> to open: the element a JokiDialogContent renders. */
  readonly dialog: string;
  /** Whether a key pressed anywhere in the page opens the dialog, such as Control+K. */
  readonly shortcut?: ((event: KeyboardEvent) => boolean) | undefined;
  /** Runs each time this script opens the dialog, such as to focus a field in it. */
  readonly onOpen?: ((dialog: HTMLDialogElement) => void) | undefined;
}

/**
 * Opens the dialog on a click on one of its controls or on the shortcut, with one click and one keydown listener on
 * the document, so a control rendered later needs nothing more. It installs once per `dialog` selector in a document,
 * marked in `data-joki-dialog-input` on <html>, and returns a cleanup function that removes its listeners. An event
 * that another listener has already handled with `preventDefault()` is left alone.
 */
export function openDialogOnInput({ control, dialog, shortcut, onOpen }: DialogInput): () => void {
  return installOncePerDocument("data-joki-dialog-input", dialog, () => {
    function open(event: Event): void {
      const element = document.querySelector(dialog);
      if (!(element instanceof HTMLDialogElement)) return;
      // A control may be a link to a search page, the way to search without a script.
      event.preventDefault();
      if (element.open) return;
      element.showModal();
      onOpen?.(element);
    }

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !(event.target instanceof Element)) return;
      if (event.target.closest(control) !== null) open(event);
    };
    const onKeydown =
      shortcut === undefined
        ? undefined
        : (event: KeyboardEvent) => {
            if (!event.defaultPrevented && shortcut(event)) open(event);
          };

    document.addEventListener("click", onClick);
    if (onKeydown !== undefined) document.addEventListener("keydown", onKeydown);
    return () => {
      document.removeEventListener("click", onClick);
      if (onKeydown !== undefined) document.removeEventListener("keydown", onKeydown);
    };
  });
}
