import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** The painted cities are samples made on a plan that forbids releasing them, so only the simulated phone gets their pictures. */
const samplesStayHome: Plugin = {
  name: "samples-stay-home", enforce: "pre", apply: "build",
  load: (id) => (process.env.DESK !== "1" && /landscapes\/pictures\/.+\.webp/.test(id.replaceAll("\\", "/")) ? 'export default ""' : null),
};

// scripts/prepare.mjs gathers the models, moves and faces into .public first.
export default defineConfig({
  root: here("."),
  publicDir: here("../.public"),
  plugins: [react(), samplesStayHome],
  resolve: { alias: [{ find: /^\.\/CardAlive$/, replacement: here("./src/CardAlive.tsx") }] },
  css: { postcss: { plugins: [] } },
  define: { __DESK__: JSON.stringify(process.env.DESK === "1") },
  build: { outDir: here("../dist/web"), emptyOutDir: true, target: "chrome90", chunkSizeWarningLimit: 2000 },
  server: { fs: { allow: [here("../..")] } },
});
