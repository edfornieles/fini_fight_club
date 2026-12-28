// What the iPhone app needs besides the page: the shared rules as one file its own code can run (core.ts), the pictures of rain, snow and light,
// the list of towns, and where the totals go.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";

const here = (p) => fileURLToPath(new URL(p, import.meta.url)), out = here("../iphone/bundle/iphone/"), air = here("../android/app/src/main/res/drawable-nodpi/");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({ entryPoints: [here("../web/src/iphone/core.ts")], bundle: true, minify: true, format: "iife", globalName: "Finiboo", target: "safari17", outfile: `${out}core.js` });
for (const f of readdirSync(air)) if (f.startsWith("air_")) cpSync(air + f, out + f);
writeFileSync(`${out}towns.txt`, gunzipSync(readFileSync(here("../towns/towns.bin")))); // unpacked, so a widget can look through it without holding it all
cpSync(here("../web/src/server.json"), `${out}server.json`);
