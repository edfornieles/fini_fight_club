// Puts the story in order, and looks after loading, the buttons and what's remembered.
import * as S from "./stage.js";
import * as A from "./sound.js";
import * as P from "./sets.js";
import { lush } from "./paint.js";
import * as H from "./hair.js";
import "./sets2.js";
import { loadFiniboo, glb, slim } from "./finiboo.js";
import { SPY, BOSS, brag, binSay } from "./names.js";
import { host, count, report, shares, afresh } from "./share.js"; import { toys } from "./toys.js"; import { Pace } from "./pace.js"; import { line } from "./get.js";
import { Sequence } from "./sequence.js";
import { $, cast, show, clear, tap, pressed, rest, at, cam, FAST } from "./direct.js";
import { street, drop, arrive, sees, tidy, START } from "./opening.js";
import { play, met, missed } from "./catch.js";
import { limousine, rooftop, bill } from "./dinner.js";
import { feast, makeChips } from "./feast.js";

const KEEP = "honeytrap-2"; let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch {}
const facts = { level: "auto", best: 0, chips: 0, mostChips: 0, lost: 0, played: 0, ...kept }, save = () => { try { localStorage.setItem(KEEP, JSON.stringify(facts)); } catch {} };
// How fast this page's own files came, in Mbit/s, leaving out the pauses: a browser's own estimate starts as a guess, and a low one.
const pull = () => { const list = performance.getEntriesByType("resource").filter((e) => e.transferSize > 2000 && e.responseStart && !/mp4/.test(e.name)).map((e) => [e.responseStart, e.responseEnd, e.transferSize]).sort((a, b) => a[0] - b[0]); let sum = 0, busy = 0, end = 0; for (const [a, b, n] of list) { sum += n; busy += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); } if (sum < 15e4) return facts.line || 99; facts.line = Math.min(99, sum * 8 / Math.max(20, busy) / 1000); return facts.line; };
// Slow lines and phones that struggled last time get everybody in a lighter copy: the same looks in a quarter of the size.
slim.on = !window.FILM && (!!navigator.connection?.saveData || pull() < 6 || (facts.tier > 1 && Date.now() - (facts.tierAt || 0) < 6048e5));
// ---- who's needed when. She comes first, so the street can start while the rest get ready.
const WHO = { Montague: 4586, Mortimer: 2932, Monocle: 2939, Velour: 7793, Fandancer: 8267, Mirrorball: 1195, Contessa: 1268, Baron: 7322, Guard: 7754, Guard2: 9034, Snap: 2620, Snap2: 5945, Humphrey: 7224, Topper: 5625 };
// The first game only needs the first seven, so it waits for them and nobody else.
const SEVEN = START.map((g) => g[0]); let seated = 0, sit; const party = new Promise((yes, no) => { sit = { yes, no }; }); party.catch(() => {}); party.part = () => (seated + Math.min(2, in1)) / 9;
const here = [], news = { hurry: null }; let hurried = new Promise((yes) => { news.hurry = yes; });
const come = async (n, id, dress) => { const f = await loadFiniboo(id); await dress?.(f); f.body.visible = false; cast[n] = f; S.scene.add(f.body); };
// A guest who can't get here is stood in for by another who has, so nobody waits at the door for ever. Whoever has been used least, and never anybody so wide they'd hide the room.
const used = {}, WIDE = [8267, 1268, 1195], double = () => { const l = here.filter((id) => !WIDE.includes(id) && !isNaN(id)); const id = (l.length ? l : here).sort((a, b) => (used[a] || 0) - (used[b] || 0))[0] ?? "boss"; used[id] = (used[id] || 0) + 1; return id; };
const guest = async (n, id, dress) => {
  const real = (async () => { const f = await loadFiniboo(id); await dress?.(f); return f; })();
  try { const f = await Promise.race([real, hurried.then(() => { throw new Error("late"); })]); f.body.visible = false; cast[n] = f; S.scene.add(f.body); here.push(id); used[id] = (used[id] || 0) + 1; }
  catch (e) { console.warn(n, e); await come(n, double()); real.then((f) => { waiting.push([n, f]); here.push(id); if (story.now?.id === "game" && !$("hud").hidden) swap(); }, () => {}); }
};
/** The real guest has turned up after all, and takes the place of whoever stood in. Straight away in the first game, otherwise between scenes. */
const waiting = [], swap = () => { for (const [n, f] of waiting.splice(0)) { const old = cast[n], a = old.body, b = f.body; b.visible = a.visible; b.position.copy(a.position); b.rotation.copy(a.rotation); cast[n] = f; S.scene.add(b); old.rest?.(); a.removeFromParent(); } };
const her = come(SPY, "spy", H.bob), him = come(BOSS, "boss", async (f) => { await H.saltAndPepper(f).catch(() => {}); S.spectacles(f); });
const queue = Object.entries(WHO), all1 = queue.length + 2; let in1 = 0; const one = () => { in1++; }; her.then(one, () => {}); him.then(one, () => {});
const crowd = (async () => { await her; await him; await Promise.all([0, 1, 2].map(async () => { while (queue.length) { const [n, id] = queue.shift(); await guest(n, id); one(); if (SEVEN.includes(n) && ++seated === 7) sit.yes(); } })); })(); crowd.part = () => in1 / all1;
crowd.catch(sit.no);
/** While the fiction card or the opening film covers the screen, the party is painted and drawn once behind it, a few things at a time, so the first game starts straight away and the film never stumbles. */
const rehearse = async () => {
  const on = () => !facts.live && !window.FILM && (story.now?.id === "note" ? !$("note").hidden : story.now?.id === "street" && !$("film").hidden && $("film").className !== "wait"), nap = (ms) => new Promise((yes) => setTimeout(yes, ms));
  const turn = async () => { for (let i = 0; i < 200; i++) { if (on()) return true; if (story.at > 1) return false; await nap(200); } return false; }, room = S.rooms.party, all = new Set();
  room.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const k of ["map", "emissiveMap", "alphaMap", "normalMap", "roughnessMap"]) if (m[k]?.isTexture) all.add(m[k]); });
  for (const t of all) { if (!await turn()) return; S.send(t); await nap(30); }
  // Everything stays where it is, lamps too, and only a few things at a time are let into the picture.
  const things = []; room.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite) things.push(o); });
  const draw = (some, who) => { clear(); P.place("party"); cam([0, 1.5, 0], [0, .1, 1], 4); const far = things.filter((o) => o.frustumCulled); for (const o of things) o.layers.mask = 0; for (const o of some) { o.layers.mask = 1; o.frustumCulled = false; } for (const n of who) at(n, 0, 0); try { S.once(); } finally { for (const o of far) o.frustumCulled = true; for (const o of things) o.layers.mask = 1; clear(); } };
  for (let i = 0; i < things.length; i += 8) { if (!await turn()) return; draw(things.slice(i, i + 8), []); await nap(60); }
  await party; for (const n of [BOSS, ...SEVEN]) { if (!await turn()) return; draw([], [n]); await nap(120); }
};
/** Waits for something to arrive, and says how far it's got. After 25 seconds it goes on without whoever's missing; if it can't, there's a Try again. */
const ready = async (ctx, what) => { let here = false, bad = false; what.then(() => { here = true; }, (e) => { bad = true; why = String(e?.message ?? e); }); await Promise.resolve(); if (here) return; await rest(ctx, .05, false); if (here) return; const c = show("cap", "<div><span>The guests are arriving…</span><p></p></div>"), p = c.querySelector("p"), t0 = performance.now(); let hurry = false, had = -1, since = t0; p.style.cssText = "font-size:20px;font-weight:700;margin-top:6px";
  while (!here) { const now = performance.now(), k = what.part?.() ?? 0; if (k !== had) { had = k; since = now; } if (bad || (now - t0 > 50000 && now - since > 25000)) { c.hidden = true; await lost(ctx); } if (what.part) p.textContent = `${Math.min(99, Math.round(what.part() * 100))}%`; if (!hurry && performance.now() - t0 > (what === party ? (k > .5 ? 10000 : 25000) : slow() && k > .8 ? 2500 : 25000)) { hurry = true; news.hurry(); } await rest(ctx, .1, false); } c.hidden = true; };
let why = "waited too long"; /** True when this version of the game has been taken off the website while it was being played: its files are gone, or a web page comes instead. */
const gone = () => fetch(import.meta.url, { method: "HEAD", cache: "no-store" }).then((r) => r.status === 404 || (r.ok && /html/.test(r.headers.get("content-type") || "")), () => false);
const lost = async (ctx) => { if (host && await gone()) { let n = 0; try { n = +sessionStorage.getItem("moved") || 0; sessionStorage.setItem("moved", n + 1); } catch { n = 9; } if (n < 2) { afresh(); await new Promise(() => {}); } } count("stuck"); $("film").hidden = true; const c = show("card", `<div><h2>Something got lost on the way.</h2><p>Check your connection. You’ll carry on from here.</p><button class="big1">Try again</button><small></small></div>`); c.querySelector("small").textContent = `${story.now?.id}: ${why}`.slice(0, 140); await pressed(c); afresh(); await new Promise(() => {}); };

// The second half's people and pictures. They come once the first game's guests are in, a few at a time, so nothing stutters.
const LATE = { Prince: 1443, Cousin: 4432, Auntie: 7411, Eye: "eye", Blue: 2386, Swirl: 4245, Tall: 8447, Leaf: 6328, Pink: 229, Press3: 6312, Turnip: 1259, Chef: 582, Moss: 9038 }, lateList = Object.entries(LATE); let half = null;
let in2 = 0; const all2 = lateList.length + 4, part = async (f) => { try { return await import(`./${f}.js`); } catch { await new Promise((yes) => setTimeout(yes, 1500)); return import(`./${f}.js?again`); } };
const second = () => { if (half) return half; half = (async () => { await crowd; hurried = new Promise((yes) => { news.hurry = yes; }); const m = {}; for (const f of ["morning", "whack", "coup", "ladder"]) { m[f] = await part(f); in2++; } await Promise.all([0, 1].map(async () => { while (lateList.length) { const [n, id] = lateList.shift(); await guest(n, id, n === "Eye" ? (f) => { S.spectacles(f); H.investigator(f); } : null); in2++; } })); await Promise.race([Promise.all(["custom_run", "custom_slip", "custom_welcome", "custom_applaud", "custom_eat", "hugesurprise", "dance", "happy_jump"].map((q) => glb(`moves/${q}.json`).catch(() => {}))), hurried]); m.whack.warm(); m.ladder.warm(); return m; })(); half.part = () => in2 / all2; half.catch(() => { half = null; }); return half; };
const later = async (ctx) => { const p = second(); await ready(ctx, p); return p; };
/** The later chapters' scripts are put by early, so a new version going live can't take them away from somebody half way. */
const ahead = () => { if (ahead.did) return; ahead.did = true; crowd.then(async () => { for (const f of ["morning", "whack", "coup", "ladder", "late", "sets3", "damage", "finale", "tower", "climb"]) await fetch(new URL(`./${f}.js`, import.meta.url), { priority: "low" }).then((r) => r.arrayBuffer()).catch(() => {}); }).catch(() => {}); };
const levelNow = () => facts.level !== "auto" ? facts.level : facts.lost >= 1 ? "easy" : "normal";
async function game(ctx) {
  await ready(ctx, party); let first = true;
  for (;;) {
    const r = await play(ctx, { level: levelNow(), coach: !facts.played, slow: first }); first = false; facts.played++; window.last = r; report("catch", r.won, 0);
    if (r.won) { facts.lost = 0; facts.now = r.score; facts.record = r.score > facts.best; facts.best = Math.max(facts.best, r.score); save(); return; }
    facts.lost++; save(); await missed(ctx, r); const c = show("card", `<div><h2></h2><p></p><button class="big1">Try again</button></div>`); c.querySelector("h2").textContent = `${r.rival} caught his eye.`; c.querySelector("p").textContent = r.rivalScore - r.score < 15 ? "So close. Another second in his view and he was yours." : r.score < 25 ? "Slide into the light where he’s looking, and shove whoever’s in your way." : "The longer he looks at you without a break, the harder he falls. Keep the way clear."; await pressed(c); ctx.check(); c.hidden = true;
  }
}
/** The chips she takes home stay in the story. The later chapters can read facts.chips. */
async function dinnerGame(ctx) { await ready(ctx, crowd); const r = await feast(ctx, { level: facts.level === "auto" ? "normal" : facts.level, coach: !facts.dined }); facts.dined = 1; report("feast", true, r.chips); facts.chips = r.chips; facts.newMost = r.chips > facts.mostChips; facts.mostChips = Math.max(facts.mostChips, r.chips); facts.combo = r.top; save(); window.last = r; }
/** A bigger sack of chips makes a slightly faster scandal. */
async function damageGame(ctx) { const m = await later(ctx), r = await m.whack.whack(ctx, { level: facts.level === "auto" ? (facts.whacked && facts.rep < 50 ? "easy" : "normal") : facts.level, coach: !facts.whacked, pace: 1 + Math.min(.12, facts.chips / 12000) }); facts.whacked = 1; report("damage", r.rep >= 50, facts.chips); facts.rep = r.rep; save(); window.last = r; }
/** Three hearts, or four with a good reputation. Losing them all is one of the two endings. After a loss it gets a little slower. */
async function hearingGame(ctx) { const m = await later(ctx), r = await m.coup.comment(ctx, { level: facts.level === "auto" ? (facts.beaten ? "easy" : "normal") : facts.level, extra: facts.rep >= 70, coach: !facts.asked }); facts.asked = 1; facts.hearts = r.hearts; facts.heartsOf = r.of; facts.laughs = r.laughs; facts.won = r.won; facts.told = 0; report("hearing", r.won, facts.chips); facts.beaten = r.won ? 0 : (facts.beaten || 0) + 1; save(); window.last = r; }
/** Up the outside of the building. Falling off costs you a message to her, and another go; each go is a little kinder. */
async function towerGame(ctx) {
  const m = await later(ctx); for (;;) {
    const r = await m.ladder.ladder(ctx, { level: facts.level !== "auto" ? facts.level : ["normal", "easy", "gentle"][Math.min(2, facts.fell || 0)], from: facts.floor || 0, coach: !facts.climbed, first: !facts.fell }); window.last = r; facts.climbed = 1; report("tower", r.won, facts.chips); if (r.won) { facts.falls = facts.fell || 0; facts.fell = facts.floor = 0; save(); return; } facts.floor = r.from;
    const first = !facts.fell; facts.fell = (facts.fell || 0) + 1; save(); await m.ladder.binned(ctx, first, m.coup.onRead); $("black").className = "off"; if (first) m.ladder.sulk(); $("cap").hidden = true; const c = show("card", `<div><h2></h2><p></p><button class="big1">Climb again</button><button class="tell" id="share">${ARROW}<span>Share</span></button><p id="sent" role="status"></p></div>`); shares(c.querySelector("#share"), c.querySelector("#sent"), { say: binSay(r.floor, facts.fell), photo: "bin", line: `Fell from floor ${r.floor}. Left on read.` }); c.querySelector("h2").textContent = "Montague keeps the chair."; c.querySelector("p").textContent = `${first ? "And she left him on read." : "She’s still not replied."} You fell from floor ${r.floor} of 30.${r.from ? ` You’ve kept your place at ${r.where}, so carry on from there.` : ""}`; await new Promise((yes) => c.querySelector(".big1").addEventListener("click", () => { A.sfx.tap(); yes(); }, { once: true })); ctx.check(); c.hidden = true; $("white").className = "on";
  }
}
const ARROW = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/></svg>`;
async function end(ctx) {
  const m = await later(ctx), won = facts.won !== false; m.coup.curtain(won); A.tune(won ? "heart" : "morning"); A.hush(.6); $("black").style.transitionDuration = ".5s"; $("black").className = "off"; const n = (v) => Number(v ?? 0).toLocaleString("en-GB");
  const what = brag(facts), c = show("card", `<div><h2>${won ? `${BOSS} is back in his chair.` : "Montague keeps the chair."}</h2><p class="brag">${what.card}${won ? "" : " She left him on read."}</p><p class="tally">${n(facts.chips)} chips, ${n(facts.rep)}% reputation, ${facts.hearts ?? 0} of ${facts.heartsOf ?? 3} hearts${host?.beat ? `<br>Your friend got ${n(host.beat)} chips` : ""}</p><p id="sent" role="status">Share game with a friend</p><button class="big1" id="share">${ARROW}<span>Share</span></button>${won ? "" : `<button class="big1 soft" data-go="comment">Try the hearing again</button>`}<button class="big1 soft" data-go="street">Play again</button></div>`); const sh = c.querySelector("#share"); shares(sh, c.querySelector("#sent"), { say: what.say, photo: won ? "win" : "lose", chips: facts.chips }); toys(sh); if (!facts.told) { facts.told = 1; save(); report("story", won, facts.chips); } const b = await new Promise((yes) => c.querySelectorAll("[data-go]").forEach((q) => q.addEventListener("click", () => { A.sfx.tap(); yes(q); }, { once: true }))); ctx.check(); c.hidden = true; story.go(b.dataset.go);
}
// ---- the story. Give any drama a video: "film.mp4" and the film plays in its place.
/** Before anything else: this is made up. Three and a half seconds, or a tap. */
const fiction = async (ctx) => { const n = $("note"); n.hidden = false; S.look.skip = true; A.tune(""); await new Promise((yes) => { const t = setTimeout(yes, 3500); n.onclick = yes; story.stop = () => { clearTimeout(t); yes(); }; }); if (ctx.live) { n.className = "out"; await new Promise((yes) => setTimeout(yes, 300)); } if (ctx.live) n.hidden = true; ctx.check(); };
const STEPS = [
  { id: "note", name: "It’s fiction", kind: "drama", run: fiction },
  { id: "street", name: "The street", kind: "drama", run: async (c) => { await ready(c, her); await street(c); }, video: () => first1(), until: "game" }, { id: "drop", name: "The tape", kind: "drama", run: async (c) => { await ready(c, her); await drop(c); } },
  { id: "arrive", name: "The mansion", kind: "drama", run: async (c) => { await ready(c, crowd); await arrive(c); } }, { id: "sees", name: "She sees him", kind: "drama", run: async (c) => { await ready(c, crowd); await sees(c); } },
  { id: "game", name: "Catch His Eye", kind: "game", run: game }, { id: "met", name: "They meet", kind: "drama", run: async (c) => { await ready(c, party); await met(c); } }, 
  { id: "limo", name: "The limousine", kind: "drama", run: async (c) => { await ready(c, crowd); await limousine(c); } }, { id: "roof", name: "The rooftop", kind: "drama", run: async (c) => { await ready(c, crowd); await rooftop(c); } },
  { id: "feast", name: "The chip dinner", kind: "game", run: dinnerGame }, { id: "bill", name: "The bill", kind: "drama", run: async (c) => { await ready(c, crowd); await bill(c); } }, { id: "morning", name: "The morning after", kind: "drama", run: async (c) => { await (await later(c)).morning.morning(c); }, video: () => pick("morning.mp4") }, { id: "damage", name: "Damage Control", kind: "game", run: damageGame },
  { id: "coup", name: "The coup", kind: "drama", run: async (c) => { await (await later(c)).coup.coup(c); }, video: () => pick("coup.mp4") }, { id: "tower", name: "The Corporate Ladder", kind: "game", run: towerGame }, { id: "back", name: "Back in the chair", kind: "drama", run: async (c) => { await (await later(c)).coup.back(c); }, video: () => pick("back.mp4"), until: "comment" }, { id: "hearing", name: "The hearing", kind: "drama", run: async (c) => { await (await later(c)).coup.grilled(c); } },
  { id: "comment", name: "No Comment", kind: "game", run: hearingGame }, { id: "ending", name: "How it ends", kind: "drama", run: async (c) => { const m = await later(c); await (facts.won === false ? m.coup.defeat : m.coup.victory)(c); }, video: () => pick(facts.won === false ? "lose.mp4" : "win.mp4") },
  { id: "end", name: "Last card", kind: "card", run: end },
];
/** Plays a finished film over the scene. Gives back false if this browser can't, and then the live scene plays. Tapping does nothing; Skip works. */
// A slow line gets smaller films.
const slow = () => (slow.is ??= !!navigator.connection?.saveData || pull() < 2.2);
const ready1 = {}, films = {}, stops = {}, seen = new Set(), small = () => tierNow > 0 || pull() < 5, first1 = () => (first1.is ??= slow() ? "opening-tiny.mp4" : small() ? "opening-small.mp4" : "opening.mp4"), pick = (src) => (slow() ? src.replace(".mp4", "-tiny.mp4") : src), fetched = (src) => (films[src] ??= fetch(src, { signal: (stops[src] = new AbortController()).signal, priority: "low" }).then((r) => { if (!r.ok || /html/.test(r.headers.get("content-type") || "")) throw r; return r.blob(); }).then((b) => (ready1[src] = URL.createObjectURL(new Blob([b], { type: "video/mp4" })))).catch(() => { delete films[src]; return null; }));
// While the opening comes in, it has the line to itself until it's well ahead. The guests can wait: nobody needs them before the first game.
{ let tight = false; const v = $("film").querySelector("video"); line.film = () => !!film.wanted && !v.src.startsWith("blob:"); line.busy = () => { if (!film.wanted || v.src.startsWith("blob:") || v.error || !v.src) return (tight = false); let to = 0; for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime + .3) to = Math.max(to, v.buffered.end(i)); if (v.duration && to > v.duration - .5) return (tight = false); const ahead = to - v.currentTime; if (ahead < 5) tight = true; else if (ahead > 9 || (v.networkState === 1 && ahead > 2)) tight = false; return tight; }; }
/** Phones only let a film make sound if it starts during a tap, so the first tap starts it for a moment. */
const prime = () => { const v = $("film").querySelector("video"); if (v.src || facts.live || window.FILM) return; v.dataset.film = first1(); v.src = ready1[first1()] ?? first1(); v.play().then(() => { if ($("film").hidden) v.pause(); }).catch(() => {}); };
const film = async (src, ctx, step) => {
  if (facts.live || window.FILM) return false; const box = $("film"), v = box.querySelector("video"), back = box.querySelector("canvas"); let gone = false; story.stop = () => { gone = true; end(); }; let done; const over = new Promise((yes) => { done = yes; }), end = () => { v.pause(); v.onended = v.onerror = v.onplaying = null; done(true); };
  box.hidden = false; box.className = "wait"; box.querySelector("p").textContent = "One moment…"; $("black").className = "off"; $("white").className = ""; A.tune(""); let url = null;
  // The opening has been on its way since Begin was pressed, so it plays as it comes. The others are fetched whole beforehand, because some hosts can't send a film in pieces.
  if (v.dataset.film === src && !v.src.startsWith("blob:")) for (let i = 0; i < 90 && !gone && !v.error; i++) { const n = v.buffered.length, inHand = n ? v.buffered.end(n - 1) : 0; if (v.readyState > 2 && (!slow() || inHand > 3 || i > 70 || v.networkState === 1)) { url = src; break; } await new Promise((yes) => setTimeout(yes, 100)); }
  if (!url && !gone) url = await Promise.race([fetched(src).then((u) => u ?? src), new Promise((yes) => setTimeout(yes, 7000, src))]); if (url === src) { stops[src]?.abort(); film.wanted = !gone; } if (gone) { box.hidden = true; return true; } if (!url) { box.hidden = true; return false; }
  let bad = false, t = 0, moved = performance.now(), at = -1, got = 0, more = 0; const fail = () => { clearTimeout(t); moved = performance.now(); if (v.src.startsWith("blob:")) { v.src = src; t = setTimeout(fail, 9000); v.play().catch(() => {}); return; } bad = true; end(); }, g = (innerWidth / innerHeight > .75 || innerWidth / innerHeight < .5625) && back.getContext("2d"); v.muted = !A.isOn(); v.onended = end; v.onerror = fail; v.onplaying = () => { box.className = ""; clearTimeout(t); moved = performance.now(); }; if (v.dataset.film !== src || (v.src !== new URL(url, location.href).href && !(v.readyState > 2 && !v.error))) v.src = url; v.dataset.film = src; for (const k in ready1) if (k !== src && seen.has(k)) { URL.revokeObjectURL(ready1[k]); delete ready1[k]; delete films[k]; } seen.add(src); v.currentTime = 0; t = setTimeout(fail, 9000);
  if (step.id !== "street") setTimeout(() => { if (!gone && !v.paused && !box.hidden) S.free(true); }, 700); v.play().catch(() => { v.muted = true; v.play().catch((e) => { if (e?.name !== "NotAllowedError") return fail(); clearTimeout(t); box.querySelector("p").textContent = "Tap to carry on"; t = setTimeout(() => { bad = true; end(); }, 6000); }); }); const glow = setInterval(() => { if (g && v.readyState > 1) g.drawImage(v, 0, 0, back.width, back.height); }, tierNow > 1 ? 400 : 120); const watch = setInterval(() => { const now = performance.now(); if (document.hidden || v.currentTime !== at) { at = v.currentTime; moved = now; } else if (v.readyState < 3 && v.buffered.length && v.buffered.end(v.buffered.length - 1) > got + .2 && now - moved < 25000) { got = v.buffered.end(v.buffered.length - 1); more = now; } else if (now - Math.max(moved, more) > 8000) { if (v.duration && v.currentTime > v.duration - 1) end(); else fail(); } }, 500); S.look.skip = true; await over; film.wanted = false; clearInterval(watch); clearInterval(glow);  clearTimeout(t); S.look.skip = false; if (bad) { box.hidden = true; return false; }
  // Straight into the game: the film's last frame is white, and so is the game's first.
  // The endings finish on black instead.
  if (step.id === "ending") { $("black").style.transitionDuration = "0s"; $("black").className = ""; } else $("white").className = "on"; box.hidden = true; return true;
};
const story = new Sequence(STEPS, { video: film, enter: (s) => { swap(); if (s.id === "note" && !rehearse.did) { rehearse.did = true; setTimeout(() => rehearse().catch((e) => console.warn(e)), 400); } film.wanted = !facts.live && (s.id === "note" || s.id === "street"); pace.fresh(40, 1); facts.place = s.id; facts.placed = Date.now(); save(); mark(true); $("skip").hidden = s.kind !== "drama"; $("card").hidden = true; $("note").hidden = true; $("note").className = ""; $("ask").hidden = true; story.stop = null; $("film").hidden = true; $("film").querySelector("video").pause(); S.look.skip = false; S.look.paint = true; lush.on.value = s.kind === "game" || s.id === "met" ? 1 : .8; lush.love.value = 0; lush.beam.value.z = 0; if (s.kind !== "game") $("white").className = ""; else $("black").className = "off"; window.part = s.id; try { sessionStorage.removeItem("moved"); } catch {} if (s.id === "limo") setTimeout(() => { if (story.now?.id === "limo") S.free(); }, 2500); if (s.id === "game") ahead(); if (["limo", "roof", "bill", "morning", "damage", "coup", "tower", "back", "hearing", "comment", "ending"].includes(s.id)) second().catch(() => {}); if (!facts.live && !window.FILM) { const next = { feast: ["morning.mp4"], damage: ["coup.mp4"], tower: ["back.mp4"], comment: ["win.mp4", "lose.mp4"] }[s.id]; next?.forEach((f) => fetched(pick(f))); } } });

// ---- buttons
$("sound").onclick = () => { A.wake(); const on = A.toggle(); $("sound").className = on ? "" : "off"; $("sound").setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on"); tuck(true); $("film").querySelector("video").muted = !A.isOn(); };
$("skip").onclick = () => { tuck(); $("cap").hidden = true; const i = STEPS.findIndex((s, k) => k > story.at && s.kind !== "drama"); story.from(i < 0 ? STEPS.length - 1 : i); };
const tools = () => { const t = $("test"); t.innerHTML = `<b>Go to</b>${STEPS.reduce((a, s, i) => a + (i % 2 ? "" : "<div>") + `<button data-go="${s.id}">${s.name}</button>` + (i % 2 || i === STEPS.length - 1 ? "</div>" : ""), "")}<b>Rivals</b><div>${["auto", "easy", "normal", "hard"].map((l) => `<button data-lv="${l}" class="${facts.level === l ? "on" : ""}">${l[0].toUpperCase() + l.slice(1)}</button>`).join("")}</div><b>Chapters 1, 3 and 4 as</b><div><button data-live="" class="${facts.live ? "" : "on"}">Films</button><button data-live="1" class="${facts.live ? "on" : ""}">Live scenes</button></div>`; };
// Everything sits behind one small tab on the right edge. It slides shut by itself.
let shutAt = 0; function tuck(open) { clearTimeout(shutAt); $("bar").className = open ? "open" : ""; $("tab").setAttribute("aria-expanded", !!open); $("tab").setAttribute("aria-label", open ? "Hide the buttons" : "Show the buttons"); if (open) shutAt = setTimeout(tuck, 5000); }
$("tab").onclick = () => tuck(!$("bar").className);
// Test controls are for us: add ?test to the address, or hold the tab down for two seconds. Players inside the website never get them.
$("tools").hidden = !host?.leave; if (host) $("tools").onclick = () => { A.sfx.tap(); host.leave?.(); };
else { const show1 = () => { tools(); $("test").hidden = !$("test").hidden; tuck(); }; let held = 0; $("tab").addEventListener("pointerdown", () => { held = setTimeout(show1, 2000); }); for (const e of ["pointerup", "pointercancel", "pointerleave"]) $("tab").addEventListener(e, () => clearTimeout(held)); $("tab").addEventListener("contextmenu", (e) => e.preventDefault()); if (new URLSearchParams(location.search).has("test")) show1(); }
$("test").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; A.wake(); prime(); if (b.dataset.live != null) { facts.live = b.dataset.live; save(); tools(); return; } if (b.dataset.lv) { facts.level = b.dataset.lv; save(); tools(); if (story.now?.kind === "game") story.again(); else return; } else story.go(b.dataset.go); $("test").hidden = true; };
document.querySelector("canvas").addEventListener("pointerup", () => tap()); addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && story.now?.kind === "drama" && e.target === document.body) tap(); });
document.addEventListener("visibilitychange", () => { A.pause(document.hidden); const v = $("film").querySelector("video"); if (!$("film").hidden) { if (document.hidden) v.pause(); else v.play().catch(() => {}); } });

// ---- the picture, and a softer one on phones that can't keep up
// If a scene breaks and stays broken for a second or two, the story moves on.
// Small older iPhones and phones with little memory begin a level or two down, before anything has been slow.
const first = () => { const few = navigator.deviceMemory || 8, old = /iPhone/.test(navigator.userAgent) && devicePixelRatio <= 2 && Math.min(screen.width, screen.height) <= 375; return old || few <= 2 ? 2 : few <= 4 || (/Android/.test(navigator.userAgent) && navigator.hardwareConcurrency <= 4) ? 1 : 0; };
const pace = new Pace(), WEEK = 6048e5; let was = 0, broken = 0, drawn = 0, tierNow = S.tier(FAST || window.FILM ? 0 : Date.now() - (facts.tierAt || 0) < WEEK ? Math.max(facts.tier || 0, first()) : first());
// If the browser closed the page by itself while it was being played, it was probably too much for the phone: begin again a lot lighter.
const mark = (on) => { try { on ? sessionStorage.setItem("playing", 1) : sessionStorage.removeItem("playing"); } catch {} }; { let cut = false; try { cut = !!sessionStorage.getItem("playing"); } catch {} mark(false); if (cut && !FAST && !window.FILM) { count("dropped"); tierNow = S.tier(Math.max(2, tierNow)); facts.tier = tierNow; facts.tierAt = Date.now(); save(); } }
addEventListener("pagehide", () => mark(false)); addEventListener("pageshow", () => mark(!document.hidden && story?.at >= 0)); document.addEventListener("visibilitychange", () => mark(!document.hidden && story.at >= 0));
let told = false; const light = () => { if (tierNow > 1 && !told) { told = true; count("light"); } }; light();
const lighter = (by) => { if (!by || FAST || window.FILM || tierNow > 2) return; tierNow = S.tier(tierNow + by); light(); facts.tier = tierNow; facts.tierAt = Date.now(); save(); };
const loop = (now) => {
  requestAnimationFrame(loop); const gap = (now - was) / 1000; if (FAST ? gap < .05 : tierNow > 1 && gap < .03) return; was = now;
  // Nothing behind a film can be seen, so nothing is moved or drawn.
  if (!$("film").hidden && $("film").className !== "wait") { pace.fresh(6); return; }
  try { S.frame(Math.min(gap, .2)); broken = 0; } catch (e) { if (!broken) console.warn(e); if (++broken === 90 && story.at >= 0 && story.at < STEPS.length - 1) { broken = 0; story.skip(); } }
  A.music(); drawn++; if (!S.look.skip) lighter(pace.add(gap, tierNow > 1));
};
requestAnimationFrame(loop); if (window.FILM) await her;
// The first card is a picture until she's here. Then it's really her.
S.look.skip = true; her.then(() => { if (story.at >= 0) return; clear(); $("card").hidden = false; P.place("street"); at(SPY, 0, -.6, .05, "custom_breathe", { eyes: "own", mouth: "flat" }); cam([0, 1.35, -.6], [.1, .02, 1], 3.1); S.look.skip = false; pace.fresh(40, 1); setTimeout(() => { if (story.at < 0) $("black").className = "off"; }, 250); }).catch(() => {});
// If the page was reloaded or closed half way, the first card offers to carry on from there.
const back = !window.FILM && Date.now() - (facts.placed || 0) < 432e5 && STEPS.slice(2).find((s) => s.id === facts.place);
window.boot?.done(); $("wait")?.remove(); $("card").firstElementChild.insertAdjacentHTML("beforeend", back ? `<p>${back.id === "end" ? "You made it to the end." : `Last time you got to “${back.name}”.`}</p><button class="big1">Carry on</button><button class="big1 soft">Start again</button>` : `<p>He makes the chips. Her family needs them.</p><button class="big1">Begin</button>`);  window.ready = 1; window.story = story;
$("film").onclick = () => { const v = $("film").querySelector("video"); if (A.isOn()) v.muted = false; if (v.paused) v.play().catch(() => {}); };
$("card").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => { A.wake(); A.sfx.tap(); prime(); $("card").hidden = true; $("black").className = "off"; $("black").style.background = ""; if (back && !i) story.go(back.id); else story.from(0); }, { once: true }));
// Between chapters, everyone who has left the stage hands back their face pictures, and films already seen are let go.
setInterval(() => { for (const n in S.cast) { const f = S.cast[n]; if (f.body.visible) f.off = 0; else if ((f.off = (f.off || 0) + 1) === 3) f.rest?.(); } }, 1000);
// A phone short of memory can drop the picture. If it doesn't come back, start the page again: the first card offers to carry on.
{ const go = () => { if (document.hidden) return; let n = 0; try { n = +sessionStorage.getItem("lostgl") || 0; sessionStorage.setItem("lostgl", n + 1); } catch {} facts.tier = Math.min(3, Math.max(2, tierNow + 1)); facts.tierAt = Date.now(); save(); if (n < 3) afresh(); else window.boot?.fail("gl"); }; document.querySelector("canvas").addEventListener("webglcontextlost", () => { setTimeout(go, 700); document.addEventListener("visibilitychange", go); }); }
