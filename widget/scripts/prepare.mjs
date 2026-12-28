/** Gathers what the app ships with into widget/.public: Fini models, the moves it uses, fonts and painted worlds.
 *  Models come from the same place fini.boo gets them, and are kept in widget/.models between runs.
 *  `--stand-in file.glb` uses one model for every Fini, for working where that place can't be reached. */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const FROM = "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload/characters/";
const out = at("../.public/"), models = at("../.models/"), site = at("../../public/");
const standIn = process.argv[process.argv.indexOf("--stand-in") + 1];
const useStandIn = process.argv.includes("--stand-in");

const roster = readFileSync(at("../../src/game/run/roster.ts"), "utf8");
const ids = [...roster.matchAll(/^\s+\["[^"]+", (\d+), \d, "/gm)].map((m) => m[1]);
if (ids.length !== 30) throw new Error(`expected 30 Finis in the roster, found ${ids.length}`);
const clips = [...readFileSync(at("../web/src/clips.ts"), "utf8").matchAll(/"(fin_\w+)"/g)].map((m) => m[1]);

rmSync(out, { recursive: true, force: true });
for (const d of [out + "characters", out + "anim", models]) mkdirSync(d, { recursive: true });
cpSync(at("../web/public/"), out, { recursive: true });
cpSync(at("../../node_modules/three/examples/jsm/libs/draco/gltf/"), out + "draco", { recursive: true });
cpSync(`${site}finiboo-logo.svg`, `${out}finiboo-logo.svg`);
for (const id of ids) cpSync(`${site}cards/${id}.webp`, `${out}cards/${id}.webp`);
cpSync(`${site}face/`, `${out}face`, { recursive: true });
cpSync(`${site}items/`, `${out}items`, { recursive: true });
for (const c of new Set(clips)) cpSync(`${site}anim/${c}.glb`, `${out}anim/${c}.glb`);

for (const id of ids) {
  const kept = `${models}${id}.glb`;
  if (!useStandIn && !existsSync(kept)) {
    const r = await fetch(`${FROM}${id}.glb`);
    if (!r.ok) throw new Error(`Fini ${id}: HTTP ${r.status}`);
    writeFileSync(kept, Buffer.from(await r.arrayBuffer()));
    console.log(`Fini ${id}: ${Math.round(statSync(kept).size / 1024)} KB`);
  }
  cpSync(useStandIn ? standIn : kept, `${out}characters/${id}.glb`);
}
console.log(`${ids.length} Finis, ${new Set(clips).size} moves`);
