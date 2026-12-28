// What the iPhone app needs besides the page: the shared rules as one file its own code can run (core.ts), and the pictures of rain, snow and light.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = (p) => fileURLToPath(new URL(p, import.meta.url)), out = here("../iphone/bundle/iphone/"), air = here("../android/app/src/main/res/drawable-nodpi/");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({ entryPoints: [here("../web/src/iphone/core.ts")], bundle: true, minify: true, format: "iife", globalName: "Finiboo", target: "safari17", outfile: `${out}core.js` });
for (const f of readdirSync(air)) if (f.startsWith("air_")) cpSync(air + f, out + f);
