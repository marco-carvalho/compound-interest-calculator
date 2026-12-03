import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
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
});
