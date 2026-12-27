/** A phone to try the app on, for a web page: a home screen with the widget on it, and the app behind it.
 *  The widget here follows FiniWidget.java and World.java line for line, with the same pictures. The phone app never loads this. */
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clock, jump } from "./clock";
import { nameOf, useGame } from "./game";
import type { DayPart } from "../../../src/lib/dayparts";
import type { DayPhase } from "../../../src/lib/daylight";
import { lightAt, PAINTING } from "./light";
import { placeFor } from "./Place";
import { act, homeOf, treatsFor } from "./care";
import { call, type Reading } from "./native";
import { desk, GAMES, LEEDS, MARKETS, SKIES } from "./pretend";
import { clockTime, minuteOf, sitter, tripNow } from "./trips";
import { bondOf, guestOf, RIVALS, slot } from "./visits";
import "./desk.css";

/** The parts of the day, and for bed the time it is always asleep by. */
const TIMES: [DayPart | "bed", string][] = [["first", "First light"], ["morning", "Morning"], ["day", "Midday"], ["golden", "Golden hour"], ["dusk", "Sunset"], ["evening", "Evening"], ["night", "Night"], ["bed", "Asleep"]];
type Size = "large" | "wide" | "small";
const SIZES: [Size, string][] = [["large", "Big"], ["wide", "Wide"], ["small", "Small"]];
const LINES = [ // Visits.java
  ["%s came round. We have the same feet!", "%s is telling the story about the spoon again.", "Family lunch. %s ate my half."],
  ["%s is here! We're doing the dance.", "%s brought a stick. It's a really good stick.", "Me and %s are building a den."],
  ["%s says they're taller. It's the hat.", "%s is in my spot. My SPOT.", "We're having a staring contest. %s blinked."],
  ["%s is hiding behind me. Hello, %s.", "%s waved! Tiny wave. Huge news.", "%s doesn't say much. We're looking at a beetle."],
];
const ICONS = {
  feed: <><path fill="#FF5D7E" d="M12,22C7,20 3,15 3,10.5C3,7.5 5,6 7.5,6.2C9.3,6.3 10.8,7 12,7C13.2,7 14.7,6.3 16.5,6.2C19,6 21,7.5 21,10.5C21,15 17,20 12,22Z" /><path fill="#4FA95B" d="M12,7.6C9.5,7.8 7.4,6.6 6.6,4.6C8.6,4 10.4,4.4 11.4,5.4L11.4,2L12.8,2L12.8,5.4C13.8,4.4 15.6,4 17.4,4.6C16.6,6.6 14.5,7.8 12,7.6Z" /></>,
  play: <><circle cx="12" cy="12" r="9.5" fill="#7C6BF2" /><path fill="#fff" d="M4,8.6C9,11 15,11 20,8.6L20.9,11C15.4,13.6 8.6,13.6 3.1,11Z" /></>,
  chat: <><path fill="#2BA7C9" d="M12,3C6.5,3 2.5,6.4 2.5,10.8C2.5,13.3 3.8,15.4 5.8,16.8L5,21L9.3,18.3C10.2,18.5 11.1,18.6 12,18.6C17.5,18.6 21.5,15.2 21.5,10.8C21.5,6.4 17.5,3 12,3Z" /><g fill="#fff"><circle cx="7.6" cy="11" r="1.4" /><circle cx="12" cy="11" r="1.4" /><circle cx="16.4" cy="11" r="1.4" /></g></>,
  menu: <g fill="#16121D"><circle cx="7.5" cy="7.5" r="3.5" /><circle cx="16.5" cy="7.5" r="3.5" /><circle cx="7.5" cy="16.5" r="3.5" /><circle cx="16.5" cy="16.5" r="3.5" /></g>,
  close: <path fill="none" stroke="#16121D" strokeWidth="2.6" d="M5.5,5.5L18.5,18.5M18.5,5.5L5.5,18.5" />,
  more: <path fill="none" stroke="#16121D" strokeWidth="2.6" d="M7.7,5.5L14.2,12L7.7,18.5" />,
};
const Btn = ({ icon, label, onClick }: { icon: keyof typeof ICONS; label: string; onClick: () => void }) => <button className="wbtn" aria-label={label} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[icon]}</svg></button>;

export function Desk({ children }: { children: ReactNode }) {
  const g = useGame(), [, tick] = useState(0), again = () => tick((n) => n + 1);
  const [away, setAway] = useState(!!g.favourite); // looking at the home screen, not the app
  const [size, setSize] = useState<Size>("large"), [round, setRound] = useState(0);
  const go = (open: boolean, fini = 0, panel = "") => {
    Object.assign(desk, { fini, panel });
    setAway(!open);
    window.__finiEvent?.(open ? "open" : "pause");
  };
  useEffect(() => {
    desk.changed = again;
    desk.pinned = () => { desk.widgets = 1; go(false); };
    if (away) window.__finiEvent?.("pause");
    const t = setInterval(again, 15_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const phone = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { // the whole phone, always in sight
    const fit = () => phone.current!.style.setProperty("--fit", String(Math.min(1, (innerHeight - 48) / 830, (innerWidth - 40) / 393)));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  const now = clock(), minute = minuteOf(now), trip = tripNow(g.favourite, minute, g.finis.length < 2 ? 0 : g.met, g.unwrapped);
  const skip = (minutes: number) => { jump(minutes); again(); window.__finiEvent?.("time"); };
  const next = [trip.leaves, trip.back].find((t) => t > minute) ?? 0;
  // To see the weather, look at one that is never out on an adventure.
  const watch = (what: "weather" | "investments" | "football" = desk.market ? "investments" : desk.match ? "football" : "weather", live = false) => {
    const who = desk.looking && desk.looking !== g.favourite && g.finis.includes(desk.looking) ? desk.looking : g.finis.find((f) => f !== g.favourite) ?? g.favourite;
    if (g.links[who]?.source !== what) g.set({ links: { ...g.links, [who]: { source: what, config: what === "weather" ? { value: LEEDS, label: "Leeds" } : what === "football" ? { value: "1", label: "Example FC" } : { holdings: [{ value: "EX", label: "Example", shares: 1 }] } } } });
    if (what !== "investments") desk.market = "";
    if (what !== "football") desk.match = "";
    if (what !== "weather") desk.sky = ""; else if (!live) desk.sky ||= "Clear";
    go(true, who);
    again();
  };
  const light = lightAt(now, undefined, g.links), abed = now.getHours() >= 23 || now.getHours() < 5;
  const until = (part: DayPart | "bed") => {
    const at = (m: number) => new Date(now.getTime() + m * 60_000), is = (m: number) => { const t = at(m), late = t.getHours() >= 23 || t.getHours() < 5; return part === "bed" ? late : !late && lightAt(t, undefined, g.links) === part; };
    let m = 1;
    while (is(m) && m < 1440) m += 5; // the next one, not this one again
    while (!is(m) && m < 2880) m += 5;
    jump(m + (part === "day" ? 60 : 8));
    watch();
  };
  const restart = (state: object) => {
    localStorage.setItem("fini", JSON.stringify(state));
    Object.assign(desk, { widgets: 0, shown: 0, fini: 0, panel: "" });
    g.reload();
    setRound((n) => n + 1);
    setAway(false);
  };
  return (
    <>
      <div className="phone" ref={phone}>
        <div className="glass">
          <div className="inside" key={round} {...{ inert: away ? "" : undefined }}>{children}</div>
          {away && (
            <div className={`homescreen at-${PAINTING[lightAt(now, undefined, g.links)]}`}>
              <div className="status" aria-hidden="true"><span>{clockTime(minute)}</span><svg viewBox="0 0 44 16"><path fill="currentColor" d="M1 6a11 11 0 0 1 16 0L9 15ZM27 3h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H27a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM41 6h2v4h-2Z" /></svg></div>
              {desk.widgets > 0 ? <Widget key={size} size={size} now={now} open={(fini, panel) => go(true, fini, panel)} /> : <button className="nowidget" onClick={() => { desk.widgets = 1; again(); }}>Add the Finiboo widget</button>}
              <div className="apps">
                {["Photos", "Music", "Maps"].map((n, i) => <span key={n} aria-hidden="true"><i style={{ "--c": ["#ffb14a", "#ff6f8d", "#4fc38a"][i] } as CSSProperties}><svg viewBox="0 0 24 24"><path fill="#fff" d={["M4 18l5-7 4 5 3-3 4 5ZM16 6a2 2 0 1 0 .01 0Z", "M9 17V6l10-2v11h-2V8l-6 1v8ZM7 15a2.6 2.6 0 1 0 .01 0ZM16 13a2.6 2.6 0 1 0 .01 0Z", "M12 3a6 6 0 0 1 6 6c0 5-6 12-6 12S6 14 6 9a6 6 0 0 1 6-6Zm0 4a2 2 0 1 0 .01 0Z"][i]} /></svg></i>{n}</span>)}
                <button onClick={() => go(true)}><i className="fini-icon"><svg viewBox="565 -20 190 190"><path fill="#FFD95F" stroke="#fff" strokeWidth="14" strokeLinejoin="round" d="M732.1 40.7C729 34.8 723 31.2 716.3 31.4L687.9 32.1C686 32.2 684.1 31.3 682.9 29.7L666.2 7C662.2 1.7 655.7 -0.9 649.2 0.3C642.7 1.4 637.5 6 635.6 12.3L627.6 39.1C627.1 41 625.6 42.4 623.8 43L596.8 51.7C590.5 53.7 586 59 585.1 65.6C584.1 72.1 587 78.4 592.5 82.1L615.9 98C617.5 99.1 618.4 100.9 618.5 102.8L618.5 130.8C618.6 137.3 622.2 143.2 628.1 146.1C630.6 147.3 633.2 147.9 635.9 147.9C639.6 147.9 643.2 146.7 646.3 144.4L668.8 127.3C670.4 126.2 672.4 125.8 674.3 126.4L701.3 135.1C707.7 137.1 714.5 135.4 719.1 130.6C723.6 125.9 725.1 119.1 722.9 113L713.3 86.6C712.7 84.8 713 82.8 714.1 81.3L730.7 58.6C734.6 53.3 735.1 46.5 732 40.7H732.1Z" /></svg></i>Finiboo</button>
              </div>
            </div>
          )}
          {g.favourite > 0 && <button className="homebar" aria-label={away ? "Open the app" : "Go to the home screen"} onClick={() => go(away)}><i /></button>}
        </div>
      </div>
      <aside className="beside">
        {g.favourite > 0 && <>
          <h2>Weather</h2>
          <div className="keys picks" role="group" aria-label="Weather"><button aria-pressed={!desk.sky && !desk.market && !desk.match} onClick={() => { desk.sky = ""; watch("weather", true); }}>Real, right now</button>{Object.keys(SKIES).map((s) => <button key={s} aria-pressed={desk.sky === s} onClick={() => { desk.sky = s; g.set({ woke: Math.floor(minute / 1440) }); watch("weather"); }}>{s}</button>)}</div>
          <h2>Investments</h2>
          <div className="keys picks" role="group" aria-label="Investments">{Object.keys(MARKETS).map((s) => <button key={s} aria-pressed={desk.market === s} onClick={() => { desk.market = s; g.set({ woke: Math.floor(minute / 1440) }); watch("investments"); }}>{s}</button>)}</div>
          <h2>Football</h2>
          <div className="keys picks" role="group" aria-label="Football">{Object.keys(GAMES).map((s) => <button key={s} aria-pressed={desk.match === s} onClick={() => { desk.match = s; g.set({ woke: Math.floor(minute / 1440) }); watch("football"); }}>{s}</button>)}</div>
          <h2>Time of day</h2>
          <div className="keys picks" role="group" aria-label="Time of day">{TIMES.map(([t, label]) => <button key={t} aria-pressed={!!(desk.sky || desk.market || desk.match) && (abed ? t === "bed" : t === light)} onClick={() => until(t)}>{label}</button>)}</div>
        </>}
        <h2>Try the phone</h2>
        <p>Tap the widget to pat your Finiboo. Feed it, pick another from its menu, or tap its news to open the app. The bar at the bottom of the phone goes back to the home screen.</p>
        {g.favourite > 0 && <>
          <div className="time"><b>{clockTime(minute)}</b><span>{trip.state === "away" ? `${nameOf(g.favourite)} is out exploring` : trip.state === "back" ? `${nameOf(g.favourite)} is back with something` : trip.leaves ? `${nameOf(g.favourite)} sets off at ${clockTime(trip.leaves)}` : ""}</span></div>
          <div className="keys">
            <button onClick={() => (trip.state === "back" ? go(true, g.favourite) : skip(next ? next - minute + 1 : 60))}>{trip.state === "back" ? "See what it found" : trip.state === "away" ? "Skip to it coming home" : "Skip to its adventure"}</button>
            <button onClick={() => skip(30)}>Skip 30 minutes</button>
          </div>
          <div className="keys" role="group" aria-label="Widget size">{SIZES.map(([id, label]) => <button key={id} aria-pressed={size === id} onClick={() => { desk.menu = -1; setSize(id); }}>{label}</button>)}</div>
        </>}
        <div className="keys"><button onClick={() => restart({})}>Start again from the pack</button></div>
        <p className="small">The weather is real unless you pick one above, and so are the forecasts in the chat. Weather by Open-Meteo.com. The scores and prices on this page are made up. On a real phone they are live.</p>
      </aside>
    </>
  );
}

function Widget({ size, now, open }: { size: Size; now: Date; open: (fini: number, panel: string) => void }) {
  const g = useGame(), [r, setReading] = useState<Reading | null>(null), [react, setReact] = useState<{ pose: string; line: string } | null>(null), [menu, setMenu] = useState(-1);
  const fini = desk.shown && g.finis.includes(desk.shown) ? desk.shown : g.favourite, link = g.links[fini] ?? { source: "daylight", config: {} }, minute = minuteOf(now), hour = now.getHours(), half = Math.floor(minute / 30);
  useEffect(() => { let live = true; void call<Reading>("read", { fini, ...link }).then((x) => { if (live) setReading(x); }); return () => { live = false; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [fini, JSON.stringify(link), half]);
  useEffect(() => { if (!react) return; const t = setTimeout(() => setReact(null), 2600); return () => clearTimeout(t); }, [react]);

  const trip = fini === g.favourite ? tripNow(fini, minute, g.finis.length < 2 ? 0 : g.met, g.unwrapped) : null, away = trip?.state === "away", here = away ? sitter(fini, g.finis, trip.day) : fini;
  const packing = trip?.state === "packing", parcel = trip?.state === "back" && minute < trip.back + 180;
  const told = r?.warn ? null : away ? `Off exploring! Back about ${clockTime(trip.back)}.` : packing ? "I'm off on an adventure! Got my socks." : parcel ? "I'm home! I found something. Come and see!" : null;
  const night = (hour >= 23 || hour < 6) && !r?.warn && (r?.mood !== "thrilled" || !!r.sky), pose = react?.pose ?? (r?.warn ? r.pose : away ? "happy" : packing ? "packed" : parcel ? "parcel" : !r ? "calm" : night ? "asleep" : r.pose || "calm");
  let guest = size === "small" || pose === "asleep" || r?.warn ? 0 : guestOf(here, g.finis, now);
  if (away && guest === fini) guest = 0;
  const bond = guest ? bondOf(here, guest) : 0, line = react?.line ?? told ?? (!r ? "Ooh. Let me look." : guest ? LINES[bond][slot(now) % 3].replaceAll("%s", nameOf(guest)) : r.say);
  const words = (
    <button className="words" onClick={() => open(fini, "")}>
      {size !== "small" && <small>{away ? `${nameOf(fini)} is out` : r?.subject ? `${nameOf(fini)} · ${r.subject}` : nameOf(fini)}</small>}
      <b>{r?.headline ?? "Having a look"}</b>
      {size === "large" && <small>{r?.detail}</small>}
      {size !== "small" && <span>{line}</span>}
    </button>
  );
  const pat = () => { act({ do: "cuddle", fini: here }); setReact({ pose: "love", line: "Ooh. Left a bit." }); };
  const feed = () => { // Care.java
    const treat = treatsFor(homeOf(g.kept), here).find((t) => t !== "picnic"), ate = !!treat && act({ do: "feed", fini: here, treat }).ok;
    setReact({ pose: ate ? "eat" : "happy", line: ate ? "Nom nom nom!" : treat ? "I'm full! Save it for later." : "The cupboard's empty! Come and see me." });
  };
  const per = size === "large" ? 6 : 4, pages = Math.ceil(g.finis.length / per), page = Math.min(menu, pages - 1);
  const fed = <Btn icon="feed" label="Feed" onClick={feed} />, pick = <Btn icon="menu" label="Choose another Finiboo" onClick={() => setMenu(0)} />;
  return (
    <section className={`widget ${size}`} aria-label="Finiboo widget">
      <World source={link.source} reading={r} phase={PAINTING[lightAt(now, link, g.links)]} finds={g.out.slice(0, size === "large" ? 4 : 2)} seen={desk.count(0, g.out[0] ?? "")} />
      {size === "large" && words}
      <button className="pat" aria-label={`Pat ${nameOf(here)}`} onClick={pat}>
        <span className={guest ? "two" : ""}>
          {guest > 0 && <Frames key={`g${guest}`} fini={guest} pose={react && bond !== RIVALS ? "love" : bond === RIVALS ? "sulk" : bond === 3 ? "calm" : "love"} late={3} fast={!!react} />}
          <Frames key={here} fini={here} pose={pose} late={0} fast={!!react} />
        </span>
      </button>
      {size === "large" ? <div className="wbar">{fed}<Btn icon="play" label="Play" onClick={() => open(fini, "play")} /><Btn icon="chat" label="Chat" onClick={() => open(fini, "chat")} />{pick}</div>
        : size === "wide" ? <div className="side">{words}<div className="wbar">{fed}{pick}</div></div> : <>{words}<div className="wbar">{fed}{pick}</div></>}
      {menu >= 0 && (
        <div className="picker">
          <div>{g.finis.slice(page * per, page * per + per).map((id) => <button key={id} aria-pressed={id === fini} onClick={() => { desk.shown = id === g.favourite ? 0 : id; setMenu(-1); setReact(null); }}><Frames fini={id} pose="happy" late={0} still />{nameOf(id)}</button>)}</div>
          <nav><Btn icon="close" label="Close" onClick={() => setMenu(-1)} />{pages > 1 && <Btn icon="more" label="More Finiboos" onClick={() => setMenu((page + 1) % pages)} />}</nav>
        </div>
      )}
    </section>
  );
}

/** Eight photographs, forwards and back. Falls back to a happy one, or whatever there is, while the others are being taken. */
function Frames({ fini, pose, late, fast = false, still = false }: { fini: number; pose: string; late: number; fast?: boolean; still?: boolean }) {
  const all = desk.frames(fini, pose) ?? desk.frames(fini, "happy") ?? desk.any(fini) ?? [], n = all.length, [i, setI] = useState(late);
  useEffect(() => { if (still) return; const t = setInterval(() => setI((x) => x + 1), fast ? 90 : 150); return () => clearInterval(t); }, [fast, still]);
  const k = n < 2 ? 0 : i % (2 * n - 2);
  return n ? <img src={all[k < n ? k : 2 * n - 2 - k] ?? all[0]} alt="" draggable={false} /> : <span className="waiting">Getting ready</span>;
}

/** World.java, for a canvas. */
function World({ source, reading: r, phase, finds, seen }: { source: string; reading: Reading | null; phase: DayPhase; finds: string[]; seen: number }) {
  const at = useRef<HTMLCanvasElement>(null), place = placeFor(source), put = finds.join();
  useLayoutEffect(() => {
    let live = true;
    const el = at.current!, w = (el.width = el.offsetWidth * 2), h = (el.height = el.offsetHeight * 2), c = el.getContext("2d")!, unit = Math.min(w, h) / 100;
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    c.fillStyle = phase === "night" ? "#33509a" : phase === "dusk" ? "#eda8b4" : "#8fd0f4";
    c.fillRect(0, 0, w, h);
    void Promise.all([load(`/worlds/${place}-${phase}.webp`), ...put.split(",").map((id) => { const f = id && desk.frames(0, id); return f ? load(f[0]) : null; })]).then(([b, ...things]) => {
      if (!live) return;
      if (b) { const k = Math.max(w / b.width, h / b.height); c.drawImage(b, (w - b.width * k) / 2, h - b.height * k, b.width * k, b.height * k); }
      const v = r?.series.slice(-7) ?? [], lo = Math.min(...v), hi = Math.max(...v);
      const kind = r?.pose ?? "", wash = (col: string) => { c.fillStyle = col; c.fillRect(0, 0, w, h); };
      const curls = () => {
        c.strokeStyle = "#ffffffcc"; c.lineWidth = 1.1 * unit; c.lineCap = "round";
        for (const [x, y, l] of [[0.06, 0.3, 0.34], [0.52, 0.2, 0.3], [0.6, 0.62, 0.32], [0.02, 0.74, 0.24]]) { const q = 5 * unit, ex = w * (x + l); c.beginPath(); c.moveTo(w * x, h * y); c.lineTo(ex, h * y); c.arc(ex, h * y - q, q, Math.PI / 2, Math.PI / 2 - 4.36, true); c.stroke(); }
      };
      if (place === "garden" && v.length > 1) {
        const tint = ({ bigup: "#ffd45c2e", down: "#50608833", bigdown: "#35436866", shut: "#705aa026" } as Record<string, string>)[kind];
        if (tint) wash(tint);
        if (kind === "swing") curls();
        const m = r!.series.slice(-22), least = Math.min(...m), most = Math.max(...m), lit = phase !== "day" || kind === "shut", spot = (x: number, i: number) => [w * (-0.01 + (1.02 * i) / (m.length - 1)), h * (0.17 - 0.11 * (most === least ? 0.5 : (x - least) / (most - least)))];
        if (m.length > 7) {
          c.strokeStyle = "#5a4a4899"; c.lineWidth = 0.5 * unit; c.beginPath(); m.forEach((x, i) => { const [px, py] = spot(x, i); if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.stroke();
          m.forEach((x, i) => { const [px, py] = spot(x, i), last = i === m.length - 1, q = (last ? 2.6 : 1.7) * unit, ball = (rad: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(px, py + q, rad, 0, 7); c.fill(); }; if (lit || last) ball(q * 2.2, "#ffd27a40"); ball(q, lit ? "#ffecb0" : ["#ff99a8", "#ffe09e", "#b8a8ff"][i % 3]); });
        }
      }
      if (place === "garden" && v.length > 1) v.forEach((x, i) => {
        const t = hi === lo ? 0.5 : (x - lo) / (hi - lo), hang = (kind === "bigdown" ? 7 : kind === "down" ? 4.2 : 0) * unit, foot = w * (0.06 + (0.88 * i) / (v.length - 1)), high = h * 0.88 - h * (0.12 + 0.34 * t), px = foot + hang, top = high + hang * 0.9, dot = (dx: number, dy: number, q: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(px + dx, top + dy, q * unit, 0, 7); c.fill(); };
        c.strokeStyle = "#4c9a55"; c.lineWidth = 2.2 * unit; c.beginPath(); c.moveTo(foot, h * 0.88); c.lineTo(foot, high + hang); if (hang) c.quadraticCurveTo(foot, high - hang * 0.4, foot + hang, high + hang * 0.5); c.stroke();
        for (let k = 0; k < 6; k++) dot(Math.cos((k * Math.PI) / 3) * 4.2 * unit, Math.sin((k * Math.PI) / 3) * 4.2 * unit, 3.4, ["#ff7eb6", "#ffc94d", "#a98bff"][i % 3]);
        dot(0, 0, 3.2, "#fff3c4");
      });
      const wide = w > h * 1.4, big = wide ? h * 0.5 : Math.min(w, h) * 0.34, ground = h * (wide ? 0.86 : 0.78), right = wide ? w * 0.5 : w, spots = [[0.13, 0], [0.87, 0], [0.3, 0.09], [0.7, 0.09]];
      for (let i = Math.min(4, things.length) - 1; i >= 0; i--) { const q = things[i], z = big * (1 - spots[i][1] * 2); if (q) c.drawImage(q, right * spots[i][0] - z / 2, ground - h * spots[i][1] - z, z, z); }
      const sky = r?.sky ?? "";
      if (sky === "rain" || sky === "storm") {
        wash(sky === "storm" ? "#35436866" : "#476a9240");
        c.fillStyle = "#d3ecfb8c";
        for (const [x, y, q] of [[0.18, 0.93, 0.15], [0.8, 0.95, 0.2]]) { c.beginPath(); c.ellipse(w * x, h * y, w * q, w * q * 0.2, 0, 0, 7); c.fill(); }
        c.strokeStyle = "#e6f4ffb3"; c.lineWidth = 1.1 * unit; c.lineCap = "round";
        for (let i = 0; i < 70; i++) { const x = rnd() * w * 1.1, y = rnd() * h, l = (5 + rnd() * 6) * unit; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.25, y + l); c.stroke(); }
      } else if (sky === "tornado") {
        wash("#46526273");
        for (let i = 0; i <= 80; i++) {
          const u = i / 80, half = w * (0.022 + 0.09 * u * u + 0.2 * u ** 6), x = w * (0.17 + 0.025 * Math.sin(u * 5) + 0.07 * u * u), y = h * (0.6 - 0.6 * u);
          c.fillStyle = "#4a5666"; c.beginPath(); c.ellipse(x, y, half, h * 0.012, 0, 0, 7); c.fill();
          c.fillStyle = "#aeb7ad38"; c.beginPath(); c.ellipse(x - half * 0.475, y, half * 0.375, h * 0.008, 0, 0, 7); c.fill();
        }
        c.fillStyle = "#b9c0ac99";
        for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(w * (0.08 + 0.03 * i), h * 0.6, (2.5 + rnd() * 2.5) * unit, 0, 7); c.fill(); }
      } else if (sky === "snow") {
        wash("#ffffff30"); c.fillStyle = "#fffffff2";
        for (let i = 0; i < 80; i++) { c.beginPath(); c.arc(rnd() * w, rnd() * h, (0.7 + rnd() * 1.5) * unit, 0, 7); c.fill(); }
      } else if (sky === "wind") curls();
      else if (sky === "hot") {
        wash("#ffc0462e"); c.strokeStyle = "#fff6d666"; c.lineWidth = 1.3 * unit;
        for (let i = 0; i < 5; i++) { const y = h * (0.5 + i * 0.05); c.beginPath(); c.moveTo(0, y); for (let x = 0; x < 8; x++) c.quadraticCurveTo((w * (x + 0.5)) / 8, y + (x % 2 ? -2.2 : 2.2) * unit, (w * (x + 1)) / 8, y); c.stroke(); }
      } else if (sky === "frost") {
        wash("#e6f2ff59"); c.strokeStyle = "#fffffff2"; c.lineWidth = 0.5 * unit;
        for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, l = (0.8 + rnd() * 2) * unit; c.beginPath(); c.moveTo(x - l, y); c.lineTo(x + l, y); c.moveTo(x, y - l); c.lineTo(x, y + l); c.stroke(); }
      } else if (sky === "cloud") wash("#70809626"); else if (sky === "fog") wash("#e8eef280");
      if (/^(win|bigwin|cake)$/.test(r?.pose ?? "")) for (let i = 0; i < 60; i++) { c.save(); c.translate(rnd() * w, rnd() * h * 0.85); c.rotate(rnd() * 3); c.fillStyle = ["#ff7eb6", "#ffd84d", "#6fd3ff", "#8be08b", "#b79bff"][i % 5]; c.fillRect(0, 0, 3.4 * unit, 1.7 * unit); c.restore(); }
    });
    return () => { live = false; };
  }, [place, phase, r, put, seen]);
  return <canvas ref={at} className="world" aria-hidden="true" />;
}
