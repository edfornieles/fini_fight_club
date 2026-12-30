// Puts the story in order, and looks after loading, the buttons and what's remembered.
import * as S from "./stage.js";
import * as A from "./sound.js";
import * as P from "./sets.js";
import { lush } from "./paint.js";
import * as H from "./hair.js";
import "./sets2.js";
import { loadFiniboo, glb } from "./finiboo.js";
import { SPY, BOSS } from "./names.js";
import { host, report, shares } from "./share.js"; import { toys } from "./toys.js";
import { Sequence } from "./sequence.js";
import { $, cast, show, clear, tap, pressed, rest, at, cam, FAST } from "./direct.js";
import { street, drop, arrive, sees, tidy } from "./opening.js";
import { play, met, missed } from "./catch.js";
import { limousine, rooftop, bill } from "./dinner.js";
import { feast, makeChips } from "./feast.js";

const KEEP = "honeytrap-2"; let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch {}
const facts = { level: "auto", best: 0, chips: 0, mostChips: 0, lost: 0, played: 0, ...kept }, save = () => { try { localStorage.setItem(KEEP, JSON.stringify(facts)); } catch {} };
// ---- who's needed when. She comes first, so the street can start while the rest get ready.
const WHO = { Baron: 7322, Guard: 7754, Guard2: 9034, Snap: 2620, Snap2: 5945, Humphrey: 7224, Topper: 5625, Fandancer: 8267, Contessa: 1268, Velour: 7793, Mirrorball: 1195, Monocle: 2939, Montague: 4586, Mortimer: 2932 };
const come = async (n, id, dress) => { const f = await loadFiniboo(id); await dress?.(f); f.body.visible = false; cast[n] = f; S.scene.add(f.body); };
const her = come(SPY, "spy", H.bob), him = come(BOSS, "boss", async (f) => { await H.saltAndPepper(f); S.spectacles(f); });
const queue = Object.entries(WHO), crowd = (async () => { await her; await him; await Promise.all([0, 1, 2].map(async () => { while (queue.length) { const [n, id] = queue.shift(); await come(n, id); } })); })();
crowd.catch(() => {});
const ready = async (ctx, what) => { let here = false, bad = false; what.then(() => { here = true; }, () => { bad = true; }); await Promise.resolve(); if (here) return; await rest(ctx, .05, false); if (here) return; const c = show("cap", "<div><span>The guests are arriving…</span></div>"); while (!here) { if (bad) { c.innerHTML = "<div><span>Some guests got lost. Check your connection and reload.</span></div>"; } await rest(ctx, .1, false); } c.hidden = true; };

// The second half's people and pictures. They come once the first game's guests are in, a few at a time, so nothing stutters.
const LATE = { Prince: 1443, Cousin: 4432, Auntie: 7411, Eye: "eye", Blue: 2386, Swirl: 4245, Tall: 8447, Leaf: 6328, Pink: 229, Press3: 6312, Turnip: 1259, Chef: 582, Moss: 9038 }, lateList = Object.entries(LATE); let half = null;
const second = () => (half ??= (async () => { await crowd; const m = {}; for (const f of ["morning", "whack", "coup", "ladder"]) m[f] = await import(`./${f}.js`); await Promise.all([0, 1].map(async () => { while (lateList.length) { const [n, id] = lateList.shift(); await come(n, id, n === "Eye" ? (f) => { S.spectacles(f); H.investigator(f); } : null); } })); await Promise.all(["custom_run", "custom_slip", "custom_welcome", "custom_applaud", "custom_eat", "hugesurprise", "dance", "happy_jump"].map((q) => glb(`moves/${q}.json`))); m.whack.warm(); m.ladder.warm(); return m; })().catch((e) => { half = null; throw e; }));
const later = async (ctx) => { const p = second(); await ready(ctx, p); return p; };
const levelNow = () => facts.level !== "auto" ? facts.level : facts.lost >= 2 ? "easy" : "normal";
async function game(ctx) {
  await ready(ctx, crowd); let first = true;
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
async function hearingGame(ctx) { const m = await later(ctx), r = await m.coup.comment(ctx, { level: facts.level === "auto" ? (facts.beaten ? "easy" : "normal") : facts.level, extra: facts.rep >= 70, coach: !facts.asked }); facts.asked = 1; facts.hearts = r.hearts; facts.heartsOf = r.of; facts.won = r.won; facts.told = 0; report("hearing", r.won, facts.chips); facts.beaten = r.won ? 0 : (facts.beaten || 0) + 1; save(); window.last = r; }
/** Up the outside of the building. Falling off costs you a message to her, and another go; each go is a little kinder. */
async function towerGame(ctx) {
  const m = await later(ctx); for (;;) {
    const r = await m.ladder.ladder(ctx, { level: facts.level !== "auto" ? facts.level : facts.fell >= 2 ? "easy" : "normal", coach: !facts.climbed, first: !facts.fell }); window.last = r; facts.climbed = 1; report("tower", r.won, facts.chips); if (r.won) { facts.fell = 0; save(); return; }
    const first = !facts.fell; facts.fell = (facts.fell || 0) + 1; save(); await m.ladder.binned(ctx, first, m.coup.onRead); $("black").className = "off"; if (first) m.ladder.sulk(); $("cap").hidden = true; const c = show("card", `<div><h2></h2><p></p><button class="big1">Climb again</button></div>`); c.querySelector("h2").textContent = "Montague keeps the chair."; c.querySelector("p").textContent = `${first ? "And she left him on read." : "She’s still not replied."} You fell from floor ${r.floor} of 30.`; await pressed(c); ctx.check(); c.hidden = true; $("white").className = "on";
  }
}
async function end(ctx) {
  const m = await later(ctx), won = facts.won !== false; m.coup.curtain(won); A.tune(won ? "heart" : "morning"); A.hush(.6); $("black").style.transitionDuration = ".5s"; $("black").className = "off"; const n = (v) => Number(v ?? 0).toLocaleString("en-GB");
  const c = show("card", `<div><h2>${won ? `${BOSS} is back in his chair.` : "Montague keeps the chair."}</h2>${won ? "" : "<p>And she left him on read.</p>"}<dl><dt>Chips she took home</dt><dd>${n(facts.chips)}</dd>${host?.beat ? `<dt>Your friend’s score</dt><dd>${n(host.beat)}</dd>` : ""}<dt>Reputation left</dt><dd>${n(facts.rep)}</dd><dt>Hearts left at the hearing</dt><dd>${facts.hearts ?? 0} of ${facts.heartsOf ?? 3}</dd></dl><p id="sent" role="status">Share game with a friend</p><button class="big1" id="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/></svg><span>Share</span></button>${won ? "" : `<button class="big1 soft" data-go="comment">Try the hearing again</button>`}<button class="big1 soft" data-go="street">Play again</button></div>`); const sh = c.querySelector("#share"); shares(sh, c.querySelector("#sent"), won, facts.chips); toys(sh); if (!facts.told) { facts.told = 1; save(); report("story", won, facts.chips); } const b = await new Promise((yes) => c.querySelectorAll("[data-go]").forEach((q) => q.addEventListener("click", () => { A.sfx.tap(); yes(q); }, { once: true }))); ctx.check(); c.hidden = true; story.go(b.dataset.go);
}
// ---- the story. Give any drama a video: "film.mp4" and the film plays in its place.
/** Before anything else: this is made up. Three and a half seconds, or a tap. */
const fiction = async (ctx) => { const n = $("note"); n.hidden = false; S.look.skip = true; A.tune(""); await new Promise((yes) => { const t = setTimeout(yes, 3500); n.onclick = yes; story.stop = () => { clearTimeout(t); yes(); }; }); if (ctx.live) { n.className = "out"; await new Promise((yes) => setTimeout(yes, 300)); } if (ctx.live) n.hidden = true; ctx.check(); };
const STEPS = [
  { id: "note", name: "It’s fiction", kind: "drama", run: fiction },
  { id: "street", name: "The street", kind: "drama", run: street, video: "opening.mp4", until: "game" }, { id: "drop", name: "The tape", kind: "drama", run: drop },
  { id: "arrive", name: "The mansion", kind: "drama", run: async (c) => { await ready(c, crowd); await arrive(c); } }, { id: "sees", name: "She sees him", kind: "drama", run: async (c) => { await ready(c, crowd); await sees(c); } },
  { id: "game", name: "Catch His Eye", kind: "game", run: game }, { id: "met", name: "They meet", kind: "drama", run: async (c) => { await ready(c, crowd); await met(c); } }, 
  { id: "limo", name: "The limousine", kind: "drama", run: async (c) => { await ready(c, crowd); await limousine(c); } }, { id: "roof", name: "The rooftop", kind: "drama", run: async (c) => { await ready(c, crowd); await rooftop(c); } },
  { id: "feast", name: "The chip dinner", kind: "game", run: dinnerGame }, { id: "bill", name: "The bill", kind: "drama", run: async (c) => { await ready(c, crowd); await bill(c); } }, { id: "morning", name: "The morning after", kind: "drama", run: async (c) => { await (await later(c)).morning.morning(c); }, video: "morning.mp4" }, { id: "damage", name: "Damage Control", kind: "game", run: damageGame },
  { id: "coup", name: "The coup", kind: "drama", run: async (c) => { await (await later(c)).coup.coup(c); }, video: "coup.mp4" }, { id: "tower", name: "The Corporate Ladder", kind: "game", run: towerGame }, { id: "back", name: "Back in the chair", kind: "drama", run: async (c) => { await (await later(c)).coup.back(c); }, video: "back.mp4", until: "comment" }, { id: "hearing", name: "The hearing", kind: "drama", run: async (c) => { await (await later(c)).coup.grilled(c); } },
  { id: "comment", name: "No Comment", kind: "game", run: hearingGame }, { id: "ending", name: "How it ends", kind: "drama", run: async (c) => { const m = await later(c); await (facts.won === false ? m.coup.defeat : m.coup.victory)(c); }, video: () => (facts.won === false ? "lose.mp4" : "win.mp4") },
  { id: "end", name: "Last card", kind: "card", run: end },
];
/** Plays a finished film over the scene. Gives back false if this browser can't, and then the live scene plays. Tapping does nothing; Skip works. */
const ready1 = {}, films = {}, seen = new Set(), fetched = (src) => (films[src] ??= fetch(src).then((r) => { if (!r.ok) throw r; return r.blob(); }).then((b) => (ready1[src] = URL.createObjectURL(new Blob([b], { type: "video/mp4" })))).catch(() => { delete films[src]; return null; }));
/** Phones only let a film make sound if it starts during a tap, so the first tap starts it for a moment. */
const prime = () => { const v = $("film").querySelector("video"); if (v.src || facts.live || window.FILM) return; v.dataset.film = "opening.mp4"; v.src = ready1["opening.mp4"] ?? "opening.mp4"; v.play().then(() => { if ($("film").hidden) v.pause(); }).catch(() => {}); };
const film = async (src, ctx, step) => {
  if (facts.live || window.FILM) return false; const box = $("film"), v = box.querySelector("video"), back = box.querySelector("canvas"); let gone = false; story.stop = () => { gone = true; end(); }; let done; const over = new Promise((yes) => { done = yes; }), end = () => { v.pause(); v.onended = v.onerror = v.onplaying = null; done(true); };
  box.hidden = false; box.className = "wait"; box.querySelector("p").textContent = "One moment…"; $("black").className = "off"; $("white").className = ""; A.tune(""); const url = await Promise.race([fetched(src).then((u) => u ?? src), new Promise((yes) => setTimeout(yes, 7000, src))]); if (gone) { box.hidden = true; return true; } if (!url) { box.hidden = true; return false; }
  let bad = false, t = 0, moved = performance.now(), at = -1; const fail = () => { clearTimeout(t); moved = performance.now(); if (v.src.startsWith("blob:")) { v.src = src; t = setTimeout(fail, 9000); v.play().catch(() => {}); return; } bad = true; end(); }, wide = innerWidth / innerHeight > .75, g = wide && back.getContext("2d"); v.muted = !A.isOn(); v.onended = end; v.onerror = fail; v.onplaying = () => { box.className = ""; clearTimeout(t); moved = performance.now(); }; if (v.dataset.film !== src || (v.src !== url && !(v.readyState > 2 && !v.error))) v.src = url; v.dataset.film = src; for (const k in ready1) if (k !== src && seen.has(k)) { URL.revokeObjectURL(ready1[k]); delete ready1[k]; delete films[k]; } seen.add(src); v.currentTime = 0; t = setTimeout(fail, 9000);
  v.play().catch(() => { v.muted = true; v.play().catch((e) => { if (e?.name !== "NotAllowedError") return fail(); clearTimeout(t); box.querySelector("p").textContent = "Tap to carry on"; t = setTimeout(() => { bad = true; end(); }, 6000); }); }); const glow = setInterval(() => { if (g && v.readyState > 1) g.drawImage(v, 0, 0, back.width, back.height); }, 120); const watch = setInterval(() => { const now = performance.now(); if (document.hidden || v.currentTime !== at) { at = v.currentTime; moved = now; } else if (now - moved > 8000) { if (v.duration && v.currentTime > v.duration - 1) end(); else fail(); } }, 500); S.look.skip = true; await over; clearInterval(watch); clearInterval(glow);  clearTimeout(t); S.look.skip = false; if (bad) { box.hidden = true; return false; }
  // Straight into the game: the film's last frame is white, and so is the game's first.
  // The endings finish on black instead.
  if (step.id === "ending") { $("black").style.transitionDuration = "0s"; $("black").className = ""; } else $("white").className = "on"; box.hidden = true; return true;
};
const story = new Sequence(STEPS, { video: film, enter: (s) => { facts.place = s.id; facts.placed = Date.now(); save(); $("skip").hidden = s.kind !== "drama"; $("card").hidden = true; $("note").hidden = true; $("note").className = ""; $("ask").hidden = true; story.stop = null; $("film").hidden = true; $("film").querySelector("video").pause(); S.look.skip = false; S.look.paint = true; lush.on.value = s.kind === "game" || s.id === "met" ? 1 : .8; lush.love.value = 0; lush.beam.value.z = 0; if (s.kind !== "game") $("white").className = ""; else $("black").className = "off"; window.part = s.id; if (["limo", "roof", "bill", "morning", "damage", "coup", "tower", "back", "hearing", "comment", "ending"].includes(s.id)) second().catch(() => {}); if (!facts.live && !window.FILM) { const next = { feast: ["morning.mp4"], damage: ["coup.mp4"], tower: ["back.mp4"], comment: ["win.mp4", "lose.mp4"] }[s.id]; next?.forEach(fetched); } } });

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
let was = 0, slow = 0, n = 0, broken = 0; const loop = (now) => { requestAnimationFrame(loop); if (FAST && now - was < 50) return; const dt = Math.min((now - was) / 1000, FAST ? .2 : .1); was = now; try { S.frame(dt); broken = 0; } catch (e) { if (!broken) console.warn(e); if (++broken === 90 && story.at >= 0 && story.at < STEPS.length - 1) { broken = 0; story.skip(); } } A.music(); n++; if (n > 30 && dt < .1) { slow = slow * .97 + (dt > .027 ? .03 : 0); if (slow > .6) { slow = 0; S.softer(); n = -60; } } };
await her; clear(); $("card").hidden = false; P.place("street"); at(SPY, 0, -.6, .05, "custom_breathe", { eyes: "own", mouth: "flat" }); cam([0, 1.35, -.6], [.1, .02, 1], 3.1); $("black").className = "off"; requestAnimationFrame(loop);
// If the page was reloaded or closed half way, the first card offers to carry on from there.
const back = !window.FILM && Date.now() - (facts.placed || 0) < 432e5 && STEPS.slice(2).find((s) => s.id === facts.place);
$("wait").remove(); $("card").firstElementChild.insertAdjacentHTML("beforeend", back ? `<p>${back.id === "end" ? "You made it to the end." : `Last time you got to “${back.name}”.`}</p><button class="big1">Carry on</button><button class="big1 soft">Start again</button>` : `<p>He makes the chips. Her family needs them.</p><button class="big1">Begin</button>`); if (!facts.live) fetched("opening.mp4"); window.ready = 1; window.story = story;
$("film").onclick = () => { const v = $("film").querySelector("video"); if (A.isOn()) v.muted = false; if (v.paused) v.play().catch(() => {}); };
$("card").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => { A.wake(); A.sfx.tap(); prime(); $("card").hidden = true; if (back && !i) story.go(back.id); else story.from(0); }, { once: true }));
// Between chapters, everyone who has left the stage hands back their face pictures, and films already seen are let go.
setInterval(() => { for (const n in S.cast) { const f = S.cast[n]; if (f.body.visible) f.off = 0; else if ((f.off = (f.off || 0) + 1) === 3) f.rest?.(); } }, 1000);
// A phone short of memory can drop the picture. If it doesn't come back, start the page again: the first card offers to carry on.
{ const go = () => { if (!document.hidden) location.reload(); }; document.querySelector("canvas").addEventListener("webglcontextlost", () => { setTimeout(go, 700); document.addEventListener("visibilitychange", go); }); }
