import { createSSRApp, type Component } from "vue";
import { renderToString } from "vue/server-renderer";

/* The module runner of the server render environment loads this module, so Vite externalizes the two imports above
   and the component's own imports of Vue to one copy of Vue in Node. A runner inlines a bare module that it imports
   with no importer. */

/* BOUNDARY: The props a test passes are the rendered component's own props, which the component validates. */
export function renderComponent(component: Component, props: Readonly<Record<string, unknown>>): Promise<string> {
  return renderToString(createSSRApp(component, props));
}
