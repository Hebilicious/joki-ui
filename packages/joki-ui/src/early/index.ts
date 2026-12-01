/* joki-ui/early: functions for a page's inline script, which answer input before the app has loaded and leave the
   page as the components adopt it on hydration. They use the DOM only: nothing here imports Vue or XState, and nothing
   runs until a function is called. */
export { openDialogOnInput, type DialogInput } from "./dialog-input.js";
export { selectTab, selectTabsOnInput, type TabsInput } from "./tabs-input.js";
