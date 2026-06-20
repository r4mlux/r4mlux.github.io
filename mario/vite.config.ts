import { defineConfig } from "vite";

// Relative base so the built game works whether it is served from the
// site root, a subfolder (e.g. GitHub Pages /mario/dist/), or opened locally.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
