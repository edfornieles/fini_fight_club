/**
 * The asset pack for people making Finiboo games. pack/assets.json lists everything that could go in it, each with a mark:
 *   "yes" ours to share    "ask" ed hasn't said yet    "no" never goes in
 * Only ed turns an "ask" into a "yes". Making something new for the site? Put the file in its usual folder; that's all.
 *
 *   npm run pack                          what's in the next version, and what's waiting for a mark
 *   npm run pack release "what's new"     number the next version (nothing is sent to anyone)
 *   npm run pack build <empty folder>     put the current version in a folder, for the finiboo-pack repo
 *   node scripts/pack/things/make.mjs <that folder>   then add the library of 3D things, straight out of the site's scenes
 *
 * finiboo-pack has three branches. main is the pack, with the first 28 in 3D. everyone-small and everyone hold all of them, for the
 * web and for other programs. To make those again: cards.ts writes finiboos.json, the originals come from the model store,
 * plain.mjs unpacks them and mend.ts repaints the broken ones.
 */
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../.."), LIST = join(ROOT, "pack/assets.json");
const FOLDERS = { "public/anim": "moves", "public/props": "props", "public/items": "treats", "public/face": "faces" };
const MOST = { cards: 1024, characters: 1024, moves: 512, props: 512, treats: 100, faces: 100 }; // kB, small enough for a phone

const list = JSON.parse(readFileSync(LIST, "utf8"));
const save = () => writeFileSync(LIST, `{\n"version": ${list.version},\n"news": ${JSON.stringify(list.news)},\n"assets": [\n${list.assets.map((a) => JSON.stringify(a)).join(",\n")}\n]\n}\n`);
const hash = (a) => createHash("sha256").update(readFileSync(join(ROOT, a.file))).digest("hex").slice(0, 12);
const words = (file) => basename(file).replace(/\.[^.]+$/, "").replace(/^fin_(custom_)?/, "").replaceAll("_", " ");
const [command = "check", said] = process.argv.slice(2);

/** Anything new in the usual folders joins the list by itself, waiting for a mark. */
function notice() {
  const known = new Set(list.assets.map((a) => a.file)), found = [];
  for (const [folder, kind] of Object.entries(FOLDERS))
    for (const name of readdirSync(join(ROOT, folder)).sort()) {
      const file = `${folder}/${name}`;
      if (!known.has(file)) found.push({ file, kind, name: words(name), share: "ask", why: "new" });
    }
  list.assets.push(...found);
  if (found.length) save();
}
const there = (a) => !a.file || existsSync(join(ROOT, a.file));
const ready = () => list.assets.filter((a) => a.share === "yes" && there(a));
const fresh = () => ready().filter((a) => !a.since);
const changed = () => ready().filter((a) => a.since && a.file && a.hash !== hash(a));
const say = (title, items) => items.length && console.log(`\n${title} (${items.length})\n  ${items.map((a) => `${a.kind}: ${a.name}`).join("\n  ")}`);

notice();
if (command === "check") {
  console.log(`Version ${list.version}. ${ready().length} things are ours to share.`);
  say("New since that version", fresh());
  say("Changed since that version", changed());
  say("Waiting for ed's yes", list.assets.filter((a) => a.share === "ask"));
  say("On the list, but the file has gone", list.assets.filter((a) => !there(a)));
  say("Heavy for a phone", ready().filter((a) => a.file && statSync(join(ROOT, a.file)).size > MOST[a.kind] * 1024));
} else if (command === "release") {
  const news = fresh(), again = changed();
  if (!said) throw new Error('Say what\'s new, in quotes: npm run pack release "Ten weather moves"');
  if (!news.length && !again.length) throw new Error("Nothing is new, so there's no new version to make.");
  list.version++;
  list.news[list.version] = { on: new Date().toISOString().slice(0, 10), words: said, added: news.map((a) => a.name), changed: again.map((a) => a.name) };
  for (const a of [...news, ...again]) {
    a.since ??= list.version;
    if (a.file) a.hash = hash(a);
  }
  save();
  console.log(`Version ${list.version}: ${news.length} new, ${again.length} changed.`);
} else if (command === "build") {
  const out = said && resolve(said);
  if (!out || `${out}${sep}`.startsWith(ROOT + sep)) throw new Error("Name a folder outside this one.");
  if (!list.version) throw new Error("There's no version yet. Run release first.");
  if (existsSync(out) && readdirSync(out).length) throw new Error("That folder has things in it. Name an empty one.");
  // A file edited since the last release would go out without being in What's new.
  if (changed().length) throw new Error("Some files have changed since this version. Run release first.");
  const inside = ready().filter((a) => a.since), copy = (from, to) => cpSync(join(ROOT, from), join(out, to), { recursive: true });
  copy("pack/kit", ".");
  mkdirSync(join(out, "rig"));
  renameSync(join(out, "MOVES.md"), join(out, "rig/README.md"));
  copy("blender/fini_rig.blend", "rig/fini_rig.blend");
  for (const a of inside.filter((a) => !["cards", "everyone", "things"].includes(a.kind))) {
    mkdirSync(join(out, a.kind), { recursive: true });
    if (a.file) copyFileSync(join(ROOT, a.file), join(out, a.kind, basename(a.file)));
  }
  for (const f of JSON.parse(readFileSync(join(ROOT, "pack/kit/finiboos.json"), "utf8")).finiboos) if (existsSync(join(ROOT, `public/cards/${f.id}.webp`))) copy(`public/cards/${f.id}.webp`, f.picture);
  copy("pack/licences/draco-LICENSE.txt", "lib/draco/LICENSE");
  copy("public/finiboo-logo.svg", "credit/finiboo-logo.svg");
  for (const f of ["familjen-grotesk-LICENSE.txt", "familjen-grotesk-latin.woff2", "familjen-grotesk-latin-ext.woff2"]) copy(`src/styles/fonts/${f}`, `credit/${f}`);
  const three = "node_modules/three", jsm = `${three}/examples/jsm`;
  copy(`${three}/LICENSE`, "lib/LICENSE");
  copy(`${three}/build/three.module.min.js`, "lib/three.module.min.js");
  for (const f of ["loaders/GLTFLoader.js", "loaders/DRACOLoader.js", "utils/BufferGeometryUtils.js", "utils/SkeletonUtils.js"]) copy(`${jsm}/${f}`, `lib/addons/${f}`);
  for (const f of ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]) copy(`${jsm}/libs/draco/gltf/${f}`, `lib/draco/${f}`);
  const news = Object.entries(list.news).reverse().map(([n, v]) => `## Version ${n}, ${v.on}\n\n${v.words}\n${v.added.length ? `\nNew: ${v.added.join(", ")}\n` : ""}${v.changed.length ? `\nChanged: ${v.changed.join(", ")}\n` : ""}`);
  writeFileSync(join(out, "WHATS-NEW.md"), `# What's new\n\n${news.join("\n")}`);
  // The models live in the model store, so the pack's own page on GitHub fetches these.
  writeFileSync(join(out, "characters.txt"), inside.filter((a) => a.model).map((a) => `${a.model}\n`).join(""));
  console.log(`Version ${list.version}, ${inside.length} things, in ${out}. Now put the models listed in characters.txt in characters/.`);
} else throw new Error("Use check, release or build.");
