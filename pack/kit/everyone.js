/** The page for finding a Finiboo or a thing, turning it round and saving it. Open everyone.html the same way as the game. */
import * as THREE from "three";
import { allCards, allThings, loadFiniboo, loadThing } from "./finiboo.js";

const $ = (id) => document.getElementById(id), FILES = "https://raw.githubusercontent.com/edfornieles/finiboo-pack/";
const MOVES = { Breathe: "custom_breathe", Walk: "custom_walk", Run: "custom_run", Jump: "custom_jump", Dance: "dance", Eat: "custom_eat", Wave: "wave", Kite: "custom_kite", Sneeze: "custom_sneeze", Shiver: "shiver" };
const canvas = document.querySelector("canvas"), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.05, 200), turntable = new THREE.Group(), sun = new THREE.DirectionalLight("#fff", 1.6);
sun.position.set(-2, 4, 4);
scene.add(new THREE.HemisphereLight("#fff", "#d9e6c8", 2.4), sun, turntable);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));

let shown = null, me = null, turn = 0, high = 1.6, wide = 1.4;
/** Hats, wings and windmills come in every size, so the camera steps back until it all fits. */
function frame() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camera.position.set(0, high * 0.62, (Math.max(high, wide / camera.aspect) * 0.68) / Math.tan(THREE.MathUtils.degToRad(14)));
  camera.lookAt(0, high * 0.5, 0);
}
new ResizeObserver(frame).observe(canvas);

function show(body) {
  if (shown) turntable.remove(shown);
  shown = body;
  if (!body) return;
  turntable.rotation.y = 0;
  turntable.add(body);
  body.updateWorldMatrix(true, true);
  const { min, max } = new THREE.Box3().setFromObject(body, true);
  high = max.y;
  wide = 2 * Math.max(max.x, -min.x, max.z, -min.z);
  frame();
}
const save = (id, words, path) => { $(id).hidden = !path; $(id).textContent = words; $(id).href = path; };

async function pickFiniboo(card, mine) {
  $("words").textContent = `${card.words} ${card.clan}, number ${card.id}.`;
  $("line").textContent = card.model ? `await loadFiniboo("${card.name}")` : "Only a picture, no 3D model";
  save("web", "Save for the web", card.model && `${FILES}everyone-small/${card.small}`);
  save("full", "Save for Unity, Godot or Blender", card.model && `${FILES}everyone/${card.model}`);
  $("move").hidden = !card.model;
  if (!card.model) { me = null; return show(null); }
  const next = await loadFiniboo(card.id);
  await next.play(MOVES[$("move").value]);
  if (mine !== turn) return;
  me = next;
  me.update(0);
  show(me.body);
}
async function pickThing(card, mine) {
  const [w, h] = card.size, loose = card.parts.map((p) => p.replaceAll("_", " "));
  $("words").textContent = `${w} wide and ${h} tall, next to a Finiboo of about 1.5. ${card.triangles.toLocaleString("en")} triangles.${loose.length ? ` These parts turn: ${loose.join(", ")}.` : ""} Made by ${card.by}.`;
  $("line").textContent = `scene.add(await loadThing("${card.name}"))`;
  save("web", "Save it", card.model);
  $("web").download = `${card.id}.glb`;
  save("full", "", "");
  $("move").hidden = true;
  const body = await loadThing(card.id);
  if (mine !== turn) return;
  me = null;
  show(body);
}
const sorry = (e) => { $("words").textContent = e.message; };

for (const name in MOVES) $("move").add(new Option(name));
$("move").onchange = () => me?.play(MOVES[$("move").value]).catch(sorry);
canvas.onpointermove = (e) => { if (e.buttons) turntable.rotation.y += e.movementX * 0.012; };
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);

const kinds = {
  finiboos: { title: "Every Finiboo", ask: "Name, number, clan or element", one: "Finiboo", many: "Finiboos", first: "Whistle", all: await allCards(), pick: pickFiniboo, words: (c) => [c.name, c.clan, c.family, ...c.elements] },
  things: { title: "Every thing", ask: "Car, star, food, tree", one: "thing", many: "things", first: "Screaming star", all: await allThings(), pick: pickThing, words: (c) => [c.name, c.group, c.by] },
};
let kind, buttons = [];
function pick(card, button) {
  const mine = ++turn;
  for (const b of document.querySelectorAll('#all [aria-pressed="true"]')) b.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-pressed", "true");
  $("name").textContent = card.name;
  return kind.pick(card, mine).catch(sorry);
}
function find() {
  const asked = $("find").value.trim().toLowerCase();
  let n = 0;
  kind.all.forEach((c, i) => {
    const hit = !asked || String(c.id) === asked || kind.words(c).some((w) => w.toLowerCase().includes(asked));
    buttons[i].hidden = !hit;
    if (hit) n++;
  });
  $("count").textContent = n ? `${n.toLocaleString("en")} ${n === 1 ? kind.one : kind.many}` : "Nothing by that name.";
}
function open(name, id) {
  kind = kinds[name];
  for (const k in kinds) $(k).setAttribute("aria-pressed", k === name);
  $("title").textContent = kind.title;
  $("find").placeholder = kind.ask;
  $("find").value = "";
  buttons = kind.all.map((card) => {
    const b = document.createElement("button"), i = new Image();
    i.loading = "lazy";
    i.src = card.picture;
    i.alt = "";
    b.append(i, card.name);
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => { history.replaceState(null, "", `#${card.id}`); pick(card, b); };
    return b;
  });
  $("all").replaceChildren(...buttons);
  find();
  const at = Math.max(0, kind.all.findIndex((c) => (id ? String(c.id) === id : c.name === kind.first)));
  pick(kind.all[at], buttons[at]);
}
$("find").oninput = find;
for (const k in kinds) $(k).onclick = () => { history.replaceState(null, "", `#${k}`); open(k); };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const seconds = Math.min(0.05, clock.getDelta());
  me?.update(seconds);
  if (!me && !still) turntable.rotation.y += seconds * 0.4;
  renderer.render(scene, camera);
});
const asked = location.hash.slice(1);
open(asked === "things" || kinds.things.all.some((t) => t.id === asked) ? "things" : "finiboos", asked in kinds ? "" : asked);
