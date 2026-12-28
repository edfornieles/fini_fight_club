/** Makes widget/towns/towns.bin, the list of towns inside the app (Towns.java), from GeoNames (CC BY 4.0).
 *  It is rarely needed again: `npm i --prefix /tmp/towns all-the-cities cities.json @photostructure/tz-lookup`, then `node widget/scripts/towns.mjs /tmp/towns`. */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const need = createRequire(`${process.argv[2]}/x.js`), cities = need("all-the-cities"), regions = new Map(need("cities.json/admin1.json").map((r) => [r.code, r.name])), zone = need("@photostructure/tz-lookup");
const country = new Intl.DisplayNames(["en-GB"], { type: "region" }), MOST = 2000;
// GeoNames calls these by their local or full names, or leaves them out for being part of somewhere else.
const CALLED = { "New York City": "New York" };

const rows = [], capitals = new Map(), tidy = (s) => (s ?? "").replace(/[\t\n]/g, " ");
for (const c of cities) {
  const [lon, lat] = c.loc.coordinates;
  if (c.featureCode === "PPLC") capitals.set(c.country, [lat, lon]);
  if (c.population < MOST && c.featureCode !== "PPLC") continue;
  if (/^PPL[HQWX]$/.test(c.featureCode) && c.population < 50_000) continue; // gone, or only a corner of a town
  const region = regions.get(`${c.country}.${c.adminCode}`);
  rows.push([tidy(CALLED[c.name] ?? c.name), tidy(region === c.name ? "" : region), c.country, country.of(c.country) ?? "", lat.toFixed(4), lon.toFixed(4), c.population, zone(lat, lon), ""]);
}
rows.sort((a, b) => b[6] - a[6]);
// A whole country is asked for at its capital.
const whole = [...capitals].map(([code, [lat, lon]]) => [country.of(code) ?? code, "", code, country.of(code) ?? "", lat.toFixed(4), lon.toFixed(4), 0, zone(lat, lon), "PCLI"]);
const text = [...whole, ...rows].map((r) => r.join("\t")).join("\n"), out = gzipSync(text, { level: 9 });
writeFileSync(fileURLToPath(new URL("../towns/towns.bin", import.meta.url)), out);
console.log(`${rows.length} towns and ${whole.length} countries: ${Math.round(out.length / 1024)} KB, ${Math.round(text.length / 1024)} KB open`);
