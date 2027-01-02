import { resolvePlacementOptions, type PlacementAlign, type PlacementOptions, type Side } from "./placement.js";

export const TRANSFORM_ORIGIN: Readonly<Record<Side, string>> = {
  bottom: "top",
  top: "bottom",
  right: "left",
  left: "right",
};

const VERTICAL_SPAN: Readonly<Record<PlacementAlign, string>> = {
  start: "span-right",
  center: "span-all",
  end: "span-left",
};

const HORIZONTAL_SPAN: Readonly<Record<PlacementAlign, string>> = {
  start: "span-bottom",
  center: "span-all",
  end: "span-top",
};

/** Chromium tries only the first five fallbacks. */
const BLOCK_FALLBACKS: Readonly<Record<"top" | "bottom", string>> = {
  bottom: "flip-block, --joki-shrink, --joki-center-below, --joki-center-above, --joki-center-below-shrink",
  top: "flip-block, --joki-shrink, --joki-center-above, --joki-center-below, --joki-center-above-shrink",
};
const CENTERED_BLOCK_FALLBACKS = "flip-block, --joki-shrink";
const INLINE_FALLBACKS_LTR =
  "flip-inline, --joki-below-end, --joki-above-end, --joki-center-below, --joki-center-above";
const INLINE_FALLBACKS_RTL =
  "flip-inline, --joki-below-start, --joki-above-start, --joki-center-below, --joki-center-above";

const px = (value: number) => `${value}px`;

export function anchoredDeclarations(options: PlacementOptions, anchorName: string, rtl = false) {
  const { side, align, offset, padding } = resolvePlacementOptions(options);
  const vertical = side === "top" || side === "bottom";
  const horizontalAlign: PlacementAlign =
    rtl && align !== "center" ? (align === "start" ? "end" : "start") : align;
  const span = vertical ? VERTICAL_SPAN[horizontalAlign] : HORIZONTAL_SPAN[align];
  const [marginTop, marginBottom, marginLeft, marginRight] = vertical
    ? [
        side === "bottom" ? offset : padding,
        side === "bottom" ? padding : offset,
        horizontalAlign === "start" ? 0 : padding,
        horizontalAlign === "end" ? 0 : padding,
      ]
    : [
        align === "start" ? 0 : padding,
        align === "end" ? 0 : padding,
        side === "right" ? offset : padding,
        side === "right" ? padding : offset,
      ];
  const centered = align === "center";
  return {
    "position-anchor": anchorName,
    "position-area": `${side} ${span}`,
    "position-try-fallbacks": !vertical
      ? rtl
        ? INLINE_FALLBACKS_RTL
        : INLINE_FALLBACKS_LTR
      : centered
        ? CENTERED_BLOCK_FALLBACKS
        : BLOCK_FALLBACKS[side === "top" ? "top" : "bottom"],
    "justify-self": vertical && centered ? "anchor-center" : "normal",
    "align-self": !vertical && centered ? "anchor-center" : "normal",
    "margin-top": px(marginTop),
    "margin-bottom": px(marginBottom),
    "margin-left": px(marginLeft),
    "margin-right": px(marginRight),
    "--joki-offset": px(offset),
    "--joki-padding": px(padding),
    "--joki-anchor-width": "anchor-size(width)",
    "--joki-available-height": `calc(100dvh - ${px(2 * padding)})`,
    "--joki-transform-origin": TRANSFORM_ORIGIN[side],
  };
}
