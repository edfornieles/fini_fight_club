import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// scripts/prepare.mjs gathers the models, moves and faces into .public first.
export default defineConfig({
  root: here("."),
  publicDir: here("../.public"),
  plugins: [react()],
  resolve: { alias: [{ find: /^\.\/CardAlive$/, replacement: here("./src/CardAlive.tsx") }] },
  css: { postcss: { plugins: [] } },
  define: { __DESK__: JSON.stringify(process.env.DESK === "1"), __STORE__: JSON.stringify(process.env.STORE === "1") },
  build: { outDir: here("../dist/web"), emptyOutDir: true, target: "chrome90", chunkSizeWarningLimit: 2000 },
  server: { fs: { allow: [here("../..")] } },
});
