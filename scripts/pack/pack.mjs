/**
 * The asset pack for people making Finiboo games. pack/assets.json lists everything that could go in it, each with a mark:
 *   "yes" ours to share    "ask" ed hasn't said yet    "no" never goes in
 * Only ed turns an "ask" into a "yes". Making something new for the site? Put the file in its usual folder; that's all.
 *
 *   npm run pack                          what's in the next version, and what's waiting for a mark
 *   npm run pack release "what's new"     number the next version (nothing is sent to anyone)
 *   npm run pack build <empty folder>     put the current version in a folder, ready to zip. Keep it out of this public repo.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../.."), LIST = join(ROOT, "pack/assets.json");
const FOLDERS = { "public/anim": "moves", "public/props": "props", "public/items": "treats", "public/face": "faces" };
const MOST = { characters: 1024, moves: 512, props: 512, treats: 100, faces: 100 }; // kB, small enough for a phone
const MODELS = "https://fini.boo/fini-assets/characters/";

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
  if (!out || `${out}${sep}`.startsWith(ROOT + sep)) throw new Error("Name a folder outside this one. The repo is public.");
  if (!list.version) throw new Error("There's no version yet. Run release first.");
  if (existsSync(out) && readdirSync(out).length) throw new Error("That folder has things in it. Name an empty one.");
  // A file edited since the last release would go out without being in What's new.
  if (changed().length) throw new Error("Some files have changed since this version. Run release first.");
  const inside = ready().filter((a) => a.since);
  for (const a of inside) {
    mkdirSync(join(out, a.kind), { recursive: true });
    if (a.file) copyFileSync(join(ROOT, a.file), join(out, a.kind, basename(a.file)));
    else {
      const res = await fetch(`${MODELS}${a.model}.glb`);
      if (!res.ok) throw new Error(`Couldn't fetch ${a.name}: ${res.status}`);
      writeFileSync(join(out, a.kind, `${a.name.toLowerCase()}.glb`), Buffer.from(await res.arrayBuffer()));
    }
  }
  mkdirSync(join(out, "credit"), { recursive: true });
  copyFileSync(join(ROOT, "public/finiboo-logo.svg"), join(out, "credit/finiboo-logo.svg"));
  copyFileSync(join(ROOT, "src/styles/fonts/familjen-grotesk-LICENSE.txt"), join(out, "credit/familjen-grotesk-LICENSE.txt"));
  for (const f of readdirSync(join(ROOT, "src/styles/fonts")).filter((f) => /^familjen.*\.(woff2?|ttf)$/.test(f))) copyFileSync(join(ROOT, "src/styles/fonts", f), join(out, "credit", f));
  copyFileSync(join(ROOT, "pack/START-HERE.md"), join(out, "START-HERE.md"));
  const news = Object.entries(list.news).reverse().map(([n, v]) => `## Version ${n}, ${v.on}\n\n${v.words}\n${v.added.length ? `\nNew: ${v.added.join(", ")}\n` : ""}${v.changed.length ? `\nChanged: ${v.changed.join(", ")}\n` : ""}`);
  writeFileSync(join(out, "WHATS-NEW.md"), `# What's new\n\n${news.join("\n")}`);
  console.log(`Version ${list.version}, ${inside.length} things, in ${out}`);
} else throw new Error("Use check, release or build.");
