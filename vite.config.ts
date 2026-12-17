import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { THEME_STORAGE_KEY } from "./src/themeKey.ts";

function injectThemeKey(): Plugin {
  return {
    name: "inject-theme-key",
    transformIndexHtml: (html) =>
      html.replaceAll("%THEME_STORAGE_KEY%", THEME_STORAGE_KEY),
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), injectThemeKey()],
  base: "/compound-interest-calculator/",
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    browser: {
      enabled: true,
      provider: playwright({ contextOptions: { locale: "en-US" } }),
      headless: true,
      instances: [{ browser: "chromium" }],
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/main.tsx"],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
