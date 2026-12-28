/** Every town with a couple of thousand people in it, from GeoNames (CC BY 4.0): the same list the phone app carries. widget/scripts/towns.mjs makes it. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";

let list;
/** A country at its capital first (`whole`), then the biggest towns. */
const towns = () => (list ??= readFile(path.join(process.cwd(), "widget", "towns", "towns.bin")).then((b) => gunzipSync(b).toString("utf8").split("\n").map((l) => {
  const [name, region, code, country, lat, lng, people, zone, whole] = l.split("\t");
  return { name, plain: bald(name), region, code, country, lat: +lat, lng: +lng, people: +people, zone, whole: !!whole };
}), (e) => { list = undefined; throw e; }));

const OTHER = { ł: "l", ø: "o", ı: "i", đ: "d", ß: "ss", æ: "ae" };
export const bald = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[łøıđßæ]/g, (c) => OTHER[c]).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const SHORT = { la: "los angeles", ny: "new york", nyc: "new york", sf: "san francisco", vegas: "las vegas", hk: "hong kong", uk: "united kingdom", usa: "united states" };

/** The biggest first, with a town of exactly that name counting for more than one that only begins with it. */
export async function findTowns(q, most = 6) {
  const [first, ...rest] = q.split(","), typed = bald(first), want = SHORT[typed] ?? typed, where = bald(rest.join(" "));
  if (!want) return [];
  const worth = (t) => (t.whole ? Infinity : t.people * (t.plain === want ? 8 : 1));
  return (await towns()).filter((t) => (t.whole ? t.plain === want : t.plain.startsWith(want)) && (!where || bald(`${t.region} ${t.country} ${t.code}`).includes(where)))
    .sort((a, b) => (worth(b) === worth(a) ? 0 : worth(b) - worth(a))).slice(0, most)
    .map((t) => ({ name: t.name, where: [t.region, t.whole ? "" : t.country].filter(Boolean).join(", "), at: `${t.lat.toFixed(3)},${t.lng.toFixed(3)}` }));
}

/** The clock of the nearest town. In the middle of an ocean, the sun's. */
export async function zoneAt(lat, lng) {
  const narrow = Math.cos((lat * Math.PI) / 180) ** 2;
  let best = 9, zone = "";
  for (const t of await towns()) {
    const y = t.lat - lat;
    if (y * y >= best || t.whole) continue;
    const x = Math.abs(t.lng - lng), w = x > 180 ? 360 - x : x, d = y * y + w * w * narrow;
    if (d < best) { best = d; zone = t.zone; }
  }
  const off = Math.round(lng / 15);
  return zone || (off ? `Etc/GMT${off > 0 ? "-" : "+"}${Math.abs(off)}` : "UTC");
}
