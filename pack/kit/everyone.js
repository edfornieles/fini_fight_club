/** The page for finding a Finiboo, turning it round and saving it. Open everyone.html the same way as the game. */
import * as THREE from "three";
import { allCards, loadFiniboo } from "./finiboo.js";

const $ = (id) => document.getElementById(id), FILES = "https://raw.githubusercontent.com/edfornieles/finiboo-pack/";
const MOVES = { Breathe: "custom_breathe", Walk: "custom_walk", Run: "custom_run", Jump: "custom_jump", Dance: "dance", Eat: "custom_eat", Wave: "wave", Kite: "custom_kite", Sneeze: "custom_sneeze", Shiver: "shiver" };
const canvas = document.querySelector("canvas"), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50), turntable = new THREE.Group(), sun = new THREE.DirectionalLight("#fff", 1.6);
sun.position.set(2, 4, 4);
scene.add(new THREE.HemisphereLight("#fff", "#d9e6c8", 2.4), sun, turntable);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));

let me = null, turn = 0, high = 1.6;
/** Hats and wings come in every size, so the camera steps back until it all fits. */
function frame() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camera.position.set(0, high * 0.62, (high * 0.68) / Math.tan(THREE.MathUtils.degToRad(14)) / Math.min(1, camera.aspect * 0.95));
  camera.lookAt(0, high * 0.5, 0);
}
new ResizeObserver(frame).observe(canvas);

async function pick(card, button) {
  const mine = ++turn;
  for (const b of document.querySelectorAll('#all [aria-pressed="true"]')) b.setAttribute("aria-pressed", "false");
  button?.setAttribute("aria-pressed", "true");
  $("name").textContent = card.name;
  $("words").textContent = `${card.words} ${card.clan}, number ${card.id}.`;
  $("line").textContent = card.model ? `await loadFiniboo("${card.name}")` : "Only a picture, no 3D model";
  for (const [id, path] of [["web", `everyone-small/${card.small}`], ["full", `everyone/${card.model}`]]) { $(id).hidden = !card.model; $(id).href = FILES + path; }
  const old = me;
  if (!card.model) { if (old) turntable.remove(old.body); me = null; return; }
  const next = await loadFiniboo(card.id);
  await next.play(MOVES[$("move").value]);
  if (mine !== turn) return;
  if (old) turntable.remove(old.body);
  me = next;
  me.update(0);
  turntable.add(me.body);
  turntable.rotation.y = 0;
  me.body.updateWorldMatrix(true, true);
  high = Math.max(1.4, new THREE.Box3().setFromObject(me.body, true).max.y);
  frame();
}
const sorry = (e) => { $("words").textContent = e.message; };

for (const name in MOVES) $("move").add(new Option(name));
$("move").onchange = () => me?.play(MOVES[$("move").value]).catch(sorry);
canvas.onpointermove = (e) => { if (e.buttons) turntable.rotation.y += e.movementX * 0.012; };
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);

const cards = await allCards(), buttons = cards.map((card) => {
  const b = document.createElement("button"), i = new Image();
  i.loading = "lazy";
  i.src = card.picture;
  i.alt = "";
  b.append(i, card.name);
  b.setAttribute("aria-pressed", "false");
  b.onclick = () => { location.hash = card.id; pick(card, b).catch(sorry); };
  return b;
});
$("all").append(...buttons);
function find() {
  const asked = $("find").value.trim().toLowerCase();
  let n = 0;
  cards.forEach((c, i) => {
    const hit = !asked || String(c.id) === asked || [c.name, c.clan, c.family, ...c.elements].some((w) => w.toLowerCase().includes(asked));
    buttons[i].hidden = !hit;
    if (hit) n++;
  });
  $("count").textContent = n ? `${n.toLocaleString("en")} Finiboo${n === 1 ? "" : "s"}` : "Nobody by that name.";
}
$("find").oninput = find;
find();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => { me?.update(Math.min(0.05, clock.getDelta())); renderer.render(scene, camera); });
const asked = location.hash.slice(1), start = Math.max(0, cards.findIndex((c) => (asked ? String(c.id) === asked : c.name === "Whistle")));
await pick(cards[start], buttons[start]).catch(sorry);
