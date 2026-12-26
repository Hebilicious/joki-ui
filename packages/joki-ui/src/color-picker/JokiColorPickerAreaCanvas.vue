<script setup lang="ts">
/* Gamut-aware 2D color-area canvas painter with 3x3 edge supersampling.

   Follows ui-sdk's area-canvas painter (https://github.com/vercel-labs/ui,
   packages/core/src/components/color-picker/color-picker-parts.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, inject, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { convertColor, type Color } from "./color-convert.js";
import type { ColorGamut } from "./color-gamut.js";
import { withChannel, type Channel, type ColorChannel } from "./color-picker-channels.js";
import { COLOR_PICKER, COLOR_PICKER_AREA } from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly x?: ColorChannel | undefined;
    readonly y?: ColorChannel | undefined;
  }>(),
  {
    x: undefined,
    y: undefined,
  },
);

const attrs = useAttrs();
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const picker = useFamily(COLOR_PICKER, "JokiColorPickerAreaCanvas", "JokiColorPicker");
const area = inject(COLOR_PICKER_AREA, null);

const definedAttrs = computed(() => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
});

const bindings = computed(() =>
  mergeProps(
    {
      "aria-hidden": "true",
      style: {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        "pointer-events": "none",
      },
    },
    definedAttrs.value,
  ),
);

const EDGE_OFFSETS = [-1 / 3, 0, 1 / 3] as const;

function fitsCanvasGamut(coords: Color["coords"]): boolean {
  for (let index = 0; index < 3; index++) {
    const channel = coords[index] ?? 0;
    if (channel < -0.000001 || channel > 1.000001) return false;
  }
  return true;
}

function paintAreaCanvas(
  canvas: HTMLCanvasElement,
  color: Color,
  gamut: ColorGamut | false,
  rtl: boolean,
  x: Channel,
  y: Channel,
): void {
  const width = Math.max(2, Math.min(160, Math.round(canvas.clientWidth)));
  const height = Math.max(2, Math.round((width * canvas.clientHeight) / Math.max(1, canvas.clientWidth)));
  const target: PredefinedColorSpace = gamut === "p3" ? "display-p3" : "srgb";
  const context = canvas.getContext("2d", { colorSpace: target });
  if (context === null) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const image = context.createImageData(width, height, { colorSpace: target });
  const base: Color = { space: color.space, coords: color.coords, alpha: 1 };
  const rowColor = (row: number) => withChannel(base, y, (1 - row / (height - 1)) * y.max);
  const colorAt = (atRow: Color, column: number) => {
    const along = column / (width - 1);
    return convertColor(withChannel(atRow, x, (rtl ? 1 - along : along) * x.max), target).coords;
  };

  const inside = new Uint8Array(width * height);
  for (let row = 0; row < height; row++) {
    const atRow = rowColor(row);
    for (let column = 0; column < width; column++) {
      const coords = colorAt(atRow, column);
      const pixel = row * width + column;
      inside[pixel] = fitsCanvasGamut(coords) ? 1 : 0;
      for (let index = 0; index < 3; index++) {
        image.data[pixel * 4 + index] = Math.round(Math.min(1, Math.max(0, coords[index] ?? 0)) * 255);
      }
    }
  }

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const pixel = row * width + column;
      const own = inside[pixel] ?? 0;
      const isEdge =
        (column > 0 && inside[pixel - 1] !== own) ||
        (column < width - 1 && inside[pixel + 1] !== own) ||
        (row > 0 && inside[pixel - width] !== own) ||
        (row < height - 1 && inside[pixel + width] !== own);
      let share = own;
      if (isEdge) {
        let count = 0;
        for (const down of EDGE_OFFSETS) {
          const atRow = rowColor(row + down);
          for (const across of EDGE_OFFSETS) {
            count += fitsCanvasGamut(colorAt(atRow, column + across)) ? 1 : 0;
          }
        }
        share = count / (EDGE_OFFSETS.length * EDGE_OFFSETS.length);
      }
      image.data[pixel * 4 + 3] = Math.round(share * 255);
    }
  }

  context.putImageData(image, 0, 0);
}

let paintedKey = "";
let frame = 0;
let observer: ResizeObserver | undefined;
let mountedView: Window | undefined;

function paint(): void {
  frame = 0;
  const canvas = canvasRef.value;
  if (canvas === null) return;
  const color = picker.color();
  const gamut = picker.gamut();
  const rtl = picker.rtl();
  const axes = picker.resolveAreaAxes(props.x ?? area?.x(), props.y ?? area?.y());
  const held = withChannel(
    withChannel({ space: color.space, coords: color.coords, alpha: 1 }, axes.x, 0),
    axes.y,
    0,
  );
  const key = `${held.space} ${axes.x.name} ${axes.y.name} ${held.coords.join(" ")} ${gamut} ${rtl} ${canvas.clientWidth}x${canvas.clientHeight}`;
  if (key === paintedKey) return;
  paintedKey = key;
  paintAreaCanvas(canvas, color, gamut, rtl, axes.x, axes.y);
}

function schedule(): void {
  const canvas = canvasRef.value;
  if (canvas === null || frame !== 0) return;
  const view = canvas.ownerDocument.defaultView ?? window;
  mountedView = view;
  frame = view.requestAnimationFrame(paint);
}

onMounted(() => {
  const canvas = canvasRef.value;
  if (canvas === null) return;
  mountedView = canvas.ownerDocument.defaultView ?? window;
  schedule();
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(schedule);
    observer.observe(canvas);
  }
});

watch(
  () => [picker.color(), picker.gamut(), picker.rtl(), props.x ?? area?.x(), props.y ?? area?.y()] as const,
  schedule,
);

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = undefined;
  if (frame !== 0) {
    (mountedView ?? window).cancelAnimationFrame(frame);
    frame = 0;
  }
});
</script>

<template>
  <canvas ref="canvas" v-bind="bindings" />
</template>
