/** Snack Rain: a whole small game to take apart. Catch the treats, dodge the chillies. Hold left or right, or use the arrow keys. */
import * as THREE from "three";
import { everyone, loadFiniboo, rate } from "./finiboo.js";

const ROUND = 45, TREATS = ["acorn", "berry", "honey", "picnic", "fizzy_pop", "tea_time"], $ = (id) => document.getElementById(id);

// ---- The place ----
const canvas = document.querySelector("canvas"), renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
scene.background = new THREE.Color("#a8dcf5");
scene.fog = new THREE.Fog("#a8dcf5", 14, 34);
scene.add(new THREE.HemisphereLight("#ffffff", "#d9d3f2", 1.7));
const sun = new THREE.DirectionalLight("#fff6e6", 1.7);
sun.position.set(-3, 8, 5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3 });
scene.add(sun);
const add = (geometry, color, x, y, z) => {
  const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  scene.add(m);
  return m;
};
add(new THREE.CylinderGeometry(30, 30, 1, 48), "#9ed36a", 0, -0.5, 0);
for (const [x, z, r, c] of [[-7, -13, 5, "#86c25c"], [6, -15, 6.5, "#7ab857"], [0, -21, 8, "#8fcf80"]]) add(new THREE.SphereGeometry(r, 32, 16), c, x, -r * 0.45, z);

const puff = new THREE.SphereGeometry(1, 20, 14), white = new THREE.MeshBasicMaterial({ color: "#f4fbff", fog: false }), clouds = [];
for (const [x, y, z, r] of [[-5, 6.8, -16, 1.1], [4.5, 8.2, -18, 1.4], [0.5, 10.5, -20, 1.2], [9, 5.6, -17, 0.9]]) {
  const cloud = new THREE.Group();
  for (const [dx, dy, k] of [[-1.2, 0, 0.75], [0, 0.35, 1], [1.2, 0, 0.7]]) {
    const m = new THREE.Mesh(puff, white);
    m.position.set(dx * r, dy * r, 0);
    m.scale.set(k * r, k * r * 0.8, k * r * 0.6);
    cloud.add(m);
  }
  cloud.position.set(x, y, z);
  scene.add(cloud);
  clouds.push(cloud);
}
const flower = new THREE.SphereGeometry(0.07, 8, 6);
for (let i = 0; i < 70; i++) {
  const far = Math.random();
  add(flower, ["#ffffff", "#ffd95f", "#ff9ec4", "#c9a7ff"][i % 4], (Math.random() * 2 - 1) * (3 + far * 7), 0.06, 1.6 - far * 11);
}

/** How far to either side there is to run. A narrow phone has less room. */
let edge = 2;
function resize() {
  const w = innerWidth, h = innerHeight, high = w < h ? 7.4 : 5.8;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.set(0, high * 0.42, high / 2 / Math.tan((camera.fov * Math.PI) / 360));
  camera.lookAt(0, high * 0.36, 0);
  edge = Math.min(3.4, (high * camera.aspect) / 2 - 0.7);
  // While the choices are up, everything moves up to stay in sight above them.
  const covered = $("who").hidden ? 0 : $("who").offsetHeight;
  camera.setViewOffset(w, h, 0, covered / 2, w, h);
}
addEventListener("resize", resize);

// ---- The rain ----
const pictures = Object.fromEntries([...TREATS, "chili"].map((t) => {
  const map = new THREE.TextureLoader().load(`treats/${t}.webp`);
  map.colorSpace = THREE.SRGBColorSpace;
  return [t, new THREE.SpriteMaterial({ map })];
}));
let falling = [];
function drop(hard) {
  const kind = Math.random() < 0.18 + hard * 0.2 ? "chili" : TREATS[Math.floor(Math.random() * TREATS.length)];
  const s = new THREE.Sprite(pictures[kind]);
  s.scale.setScalar(0.75);
  s.position.set((Math.random() * 2 - 1) * edge, 7, 0.1);
  scene.add(s);
  falling.push({ s, kind, speed: 2 + hard * 1.8 + Math.random() * 0.6 });
}

/** Little stars when something is caught, and a plink. */
const star = new THREE.MeshBasicMaterial({ color: "#fff2a8" }), hot = new THREE.MeshBasicMaterial({ color: "#ff5a3c" }), spark = new THREE.OctahedronGeometry(0.07);
let sparks = [], ears = null;
function burst(px, py, stuff) {
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(spark, stuff), a = (i / 10) * Math.PI * 2;
    m.position.set(px, py, 0.4);
    scene.add(m);
    sparks.push({ m, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2 + 1.5, life: 0.5 });
  }
}
function plink(hz, long = 0.18) {
  ears ??= new AudioContext();
  const o = ears.createOscillator(), g = ears.createGain(), t = ears.currentTime;
  o.type = "triangle";
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.14, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(ears.destination);
  o.start(t);
  o.stop(t + long);
}
const clear = () => { falling.forEach((f) => scene.remove(f.s)); falling = []; };

// ---- Whoever is playing ----
let me = null, chosen = 0;
async function choose(card, button) {
  const mine = ++chosen;
  $("go").disabled = true;
  for (const b of $("list").children) b.setAttribute("aria-pressed", String(b === button));
  $("about").textContent = `${card.name}. ${card.words}`;
  const next = await loadFiniboo(card.id);
  if (mine !== chosen) return;
  if (me) scene.remove(me.body);
  me = next;
  scene.add(me.body);
  $("go").disabled = false;
  resize();
  void me.play("custom_welcome", { once: true });
}

let hand = 0, left = 0, score = 0, row = 0, hop = 0, x = 0, wait = 0, dizzy = 0, doing = "";
const doMove = (name, options) => { if (doing !== name) { doing = name; void me.play(name, options); } };
const point = (e) => { hand = e.clientX < innerWidth / 2 ? -1 : 1; };
canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); point(e); });
canvas.addEventListener("pointermove", (e) => { if (e.buttons) point(e); });
for (const up of ["pointerup", "pointercancel"]) canvas.addEventListener(up, () => { hand = 0; });
addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") hand = -1; if (e.key === "ArrowRight") hand = 1; });
addEventListener("keyup", (e) => { if (e.key.startsWith("Arrow")) hand = 0; });

$("go").onclick = () => {
  score = row = x = hand = wait = dizzy = 0;
  left = ROUND;
  doing = "";
  clear();
  $("who").hidden = true;
  $("top").hidden = false;
  $("say").textContent = "";
  resize();
};
function finish() {
  left = 0;
  clear();
  const best = Math.max(score, Number(localStorage.getItem("snack-rain") ?? 0));
  localStorage.setItem("snack-rain", best);
  $("top").hidden = true;
  $("who").hidden = false;
  $("say").textContent = score;
  $("go").textContent = "Again";
  $("about").textContent = score === best ? `${me.card.name}'s best yet.` : `Your best is ${best}.`;
  resize();
  me.face({ eyes: "happy", mouth: "grin" });
  me.body.rotation.y = 0;
  doing = "";
  doMove("custom_applaud");
}

function play(dt) {
  left -= dt;
  if (left <= 0) return finish();
  const hard = 1 - left / ROUND;
  $("time").textContent = Math.ceil(left);
  $("score").textContent = score;

  // Quick ones run faster and lucky ones reach further, the same as in every Finiboo game.
  const speed = 2.6 + 2.4 * rate(me.card, { speed: 1 }), reach = 0.55 + 0.3 * rate(me.card, { luck: 1 });
  dizzy = Math.max(0, dizzy - dt);
  const way = dizzy ? 0 : hand;
  x = Math.max(-edge, Math.min(edge, x + way * speed * dt));
  me.body.position.x = x;
  me.body.rotation.y += (way * 1.2 - me.body.rotation.y) * Math.min(1, dt * 12);
  if (!dizzy) { me.face(); doMove(way ? "custom_run" : "custom_breathe"); }

  if ((wait -= dt) <= 0) { drop(hard); wait = 0.9 - hard * 0.45; }
  falling = falling.filter((f) => {
    f.s.position.y -= f.speed * dt;
    const { x: fx, y } = f.s.position, caught = y < 1.9 && y > 0.5 && Math.abs(fx - x) < reach;
    if (caught && f.kind === "chili") {
      score = Math.max(0, score - 3);
      dizzy = 1.2;
      row = 0;
      burst(fx, y, hot);
      plink(140, 0.4);
      me.face({ eyes: "dizzy", mouth: "wavy", brows: "worried" });
      doMove("custom_stamp");
    } else if (caught) {
      score++;
      hop = 1;
      burst(fx, y, star);
      plink([523, 587, 659, 784, 880, 1047][Math.min(5, row++)]);
    }
    if (!caught && y > 0.2) return true;
    scene.remove(f.s);
    return false;
  });
}

// ---- Go ----
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  if (left > 0) play(dt);
  else if (me) { x += (0 - x) * Math.min(1, dt * 5); me.body.position.x = x; }
  hop = Math.max(0, hop - dt * 4);
  me?.body.scale.set(1 + hop * 0.08, 1 - Math.sin(hop * Math.PI) * 0.12, 1 + hop * 0.08);
  me?.update(dt);
  sparks = sparks.filter((k) => {
    k.life -= dt;
    k.vy -= 6 * dt;
    k.m.position.x += k.vx * dt;
    k.m.position.y += k.vy * dt;
    k.m.scale.setScalar(Math.max(0, k.life * 2));
    if (k.life <= 0) scene.remove(k.m);
    return k.life > 0;
  });
  for (const c of clouds) c.position.x = c.position.x > 11 ? -11 : c.position.x + dt * 0.12;
  renderer.render(scene, camera);
});

const cast = await everyone();
for (const card of cast) {
  const b = document.createElement("button"), i = new Image();
  i.loading = "lazy";
  i.src = card.picture;
  i.alt = card.name;
  b.append(i);
  b.onclick = () => choose(card, b).catch((e) => { $("about").textContent = e.message; });
  $("list").append(b);
}
const start = Math.max(0, cast.findIndex((c) => c.name === "Twix"));
await choose(cast[start], $("list").children[start]);
$("list").children[start].scrollIntoView({ inline: "center", block: "nearest" });
