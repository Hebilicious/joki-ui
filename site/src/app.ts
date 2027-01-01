import { defineSite } from "vaporpress/client";
import { copyCodeOnClick } from "vaporpress/behaviors";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "virtual:cssforge.css";
import "./site.css";
import Layout from "./Layout.vue";

export default defineSite({
  layout: Layout,
  title: (page) => (page.path === "/" ? page.title : `${page.title} | joki-ui`),
  head: (page) => [{ tag: "meta", attrs: { name: "description", content: page.description ?? "" } }],
  enhance: () => {
    if (typeof document === "undefined") return;
    copyCodeOnClick({
      button: "button.copy-code, button.install-pill",
      code: (button) =>
        button.classList.contains("install-pill")
          ? button.querySelector("code")
          : (button.closest("figure, .code-block")?.querySelector("pre code") ?? button.parentElement?.querySelector("code")),
      copied: (button, isCopied) => {
        const label = button.querySelector("span:last-child");
        if (label) label.textContent = isCopied ? "Copied" : button.classList.contains("install-pill") ? "Copy" : "Copy";
      },
    });
  },
});
