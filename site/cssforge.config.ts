import { defineConfig } from "@hebilicious/cssforge";

const scheme = (colors: {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  muted: string;
  subtle: string;
  line: string;
  lineStrong: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  cyan: string;
  amber: string;
  danger: string;
  dangerSoft: string;
}) => ({
  value: { site: { value: colors, settings: { variantNameOnly: true } } },
});

export default defineConfig({
  colors: {
    palette: { value: {} },
    theme: {
      value: {
        light: scheme({
          bg: "#f8fafc",
          surface: "#ffffff",
          surface2: "#f1f5f9",
          surface3: "#e2e8f0",
          text: "#0f172a",
          muted: "#475569",
          subtle: "#64748b",
          line: "#d6e0ec",
          lineStrong: "#b5c5d8",
          accent: "#047857",
          accentSoft: "#e6f7f1",
          accentInk: "#ffffff",
          cyan: "#0369a1",
          amber: "#b45309",
          danger: "#be123c",
          dangerSoft: "#fff1f2",
        }),
        dark: scheme({
          bg: "#080a0f",
          surface: "#0f131c",
          surface2: "#161c29",
          surface3: "#1f2738",
          text: "#f1f5fb",
          muted: "#9aa7be",
          subtle: "#6b7891",
          line: "#232d40",
          lineStrong: "#354461",
          accent: "#2ee6a6",
          accentSoft: "#0e2924",
          accentInk: "#05140f",
          cyan: "#38e8ff",
          amber: "#ff9f43",
          danger: "#ff6370",
          dangerSoft: "#2c1118",
        }),
      },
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
