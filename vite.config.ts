import { defineConfig, loadEnv, type PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Dev-only: execute the Cloudflare Pages Functions (functions/api/*) under
// `vite dev` so /api/markets, /api/market-chart and /api/prices return real data
// locally — exactly like production. Without this the browser has to call
// CoinGecko directly, which ad blockers and per-IP rate limits frequently break
// (the batched markets feed goes null and smaller coins stop reacting). Routing
// through the dev server does the fetch server-side, sidestepping both.
function devApiFunctions(): PluginOption {
  const ROUTES: Record<string, string> = {
    "/api/markets": "markets",
    "/api/market-chart": "market-chart",
    "/api/prices": "prices",
  };
  return {
    name: "dev-api-functions",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || "";
        const pathname = url.split("?")[0];
        const fn = ROUTES[pathname];
        if (!fn) return next();
        try {
          const mod = await server.ssrLoadModule(
            path.join(server.config.root, "functions/api", `${fn}.js`),
          );
          const request = new Request(`http://localhost${url}`, { method: req.method });
          const response: Response = await mod.onRequest({ request });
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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), devApiFunctions()],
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
