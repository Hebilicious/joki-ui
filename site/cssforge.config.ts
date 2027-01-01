import { defineConfig } from "@hebilicious/cssforge";

const dark = {
  bg: "#0a0d10",
  surface: "#111519",
  surface2: "#191e23",
  surface3: "#262d34",
  text: "#f3f6f9",
  muted: "#adb6c0",
  subtle: "#919ca8",
  line: "#262d33",
  "line-strong": "#39434c",
  accent: "#5be5b0",
  "accent-hover": "#83f2c8",
  "accent-active": "#3ec996",
  "accent-soft": "#123129",
  "accent-ink": "#062218",
  cyan: "#8fcaff",
  amber: "#ffc489",
  danger: "#ff8d96",
  "danger-soft": "#3d1e26",
  "danger-ink": "#340913",
};

const light: typeof dark = {
  bg: "#fbfcfd",
  surface: "#ffffff",
  surface2: "#f1f4f6",
  surface3: "#e3e9ed",
  text: "#141a21",
  muted: "#485561",
  subtle: "#5d6b79",
  line: "#dfe5e9",
  "line-strong": "#bcc7cf",
  accent: "#007151",
  "accent-hover": "#005c42",
  "accent-active": "#004734",
  "accent-soft": "#e0f6ee",
  "accent-ink": "#ffffff",
  cyan: "#145b9a",
  amber: "#984800",
  danger: "#ae2542",
  "danger-soft": "#ffedf0",
  "danger-ink": "#ffffff",
};

const scheme = (colors: typeof dark) => ({
  value: { site: { value: colors, settings: { variantNameOnly: true } } },
});

export default defineConfig({
  colors: {
    palette: { value: {} },
    theme: {
      value: { light: scheme(light), dark: scheme(dark) },
      settings: {
        lightDark: {
          light: "light",
          dark: "dark",
          colorScheme: {
            light: '[data-theme="light"]',
            dark: '[data-theme="dark"]',
          },
        },
      },
    },
  },
});
