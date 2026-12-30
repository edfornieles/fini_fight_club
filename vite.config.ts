import { defineConfig, loadEnv, type PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { documentFor, PAGE_HEADS } from "./src/lib/pageHeads";

// Dev-only: execute the Cloudflare Pages Functions (functions/api/*) under
// `vite dev` so /api/sports and /api/voice return real data locally, exactly
// like production.
function devApiFunctions(): PluginOption {
  const ROUTES: Record<string, string> = {
    "/api/sports": "sports",
    "/api/voice": "voice",
  };
  return {
    name: "dev-api-functions",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || "";
        const pathname = url.split("?")[0];
        if (pathname === "/api/company" || pathname === "/api/chips" || pathname === "/api/weather" || pathname === "/api/sea") { // three of Vercel's (api/*)
          const { GET } = await server.ssrLoadModule(path.join(server.config.root, `${pathname.slice(1)}.js`));
          const r: Response = await GET(new Request(`http://localhost${url}`));
          res.statusCode = r.status;
          res.setHeader("content-type", "application/json");
          return void res.end(await r.text());
        }
        const fn = ROUTES[pathname];
        if (!fn) return next();
        try {
          const mod = await server.ssrLoadModule(
            path.join(server.config.root, "functions/api", `${fn}.js`),
          );
          const init: RequestInit = { method: req.method };
          if (req.method !== "GET" && req.method !== "HEAD") {
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(Buffer.from(chunk));
            init.body = Buffer.concat(chunks);
            init.headers = req.headers as HeadersInit;
          }
          const request = new Request(`http://localhost${url}`, init);
          const response: Response = await mod.onRequest({ request, env: process.env });
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await response.text());
        } catch (e) {
          console.error("[dev-api-functions]", fn, e);
          res.statusCode = 502;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: String(e) }));
        }
      });
    },
  };
}

/** A copy of the site's document for each page in pageHeads.ts, with its own title, description and picture. vercel.json serves them. */
function pageDocuments(): PluginOption {
  let out = "";
  return {
    name: "page-documents",
    apply: "build",
    configResolved(config) { out = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      const index = path.join(out, "index.html");
      if (!fs.existsSync(index)) return; // the build itself failed, and says so
      const home = fs.readFileSync(index, "utf8");
      fs.mkdirSync(path.join(out, "pages"), { recursive: true });
      for (const page of Object.keys(PAGE_HEADS)) fs.writeFileSync(path.join(out, "pages", `${page.slice(1)}.html`), documentFor(page, home));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const FINI_ASSETS_ORIGIN =
    env.VITE_FINI_ASSETS_ORIGIN ||
    "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload";
  return {
    plugins: [react(), devApiFunctions(), pageDocuments()],
    // Proxy the per-token 3D models/animations through the dev server so the
    // browser loads them same-origin (the R2 bucket sends no CORS header).
    // Mirrors the vercel.json rewrite used in production.
    server: {
      proxy: {
        "/fini-assets": {
          target: FINI_ASSETS_ORIGIN,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/fini-assets/, ""),
        },
      },
    },
    // The Big Sulk runs in a frame of its own (SulkPage.tsx), and shares its 3D library with the rest of the site.
    build: { rollupOptions: { input: { main: path.resolve("index.html"), sulk: path.resolve("play/sulk.html") } } },
    // Default cache dir works in CI/Vercel. The /tmp override is a local-dev workaround
    // for exFAT drive issues — keep it only if VITE_USE_TMP_CACHE is set.
    ...(env.VITE_USE_TMP_CACHE ? { cacheDir: "/tmp/finiliar-vite-cache" } : {}),
    test: {
      globals: true,
      environment: "node",
      include: ["src/**/*.test.{ts,tsx}"],
      exclude: ["**/._*", "**/node_modules/**"],
    },
  };
});
