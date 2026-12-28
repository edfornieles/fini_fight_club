/** A phone to try the app on, for a web page: a home screen with the widget on it, and the app behind it.
 *  The widget here follows FiniWidget.java and World.java line for line, with the same pictures. The phone app never loads this. */
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clock, jump } from "./clock";
import { nameOf, useGame } from "./game";
import { isFootball } from "../../../src/components/three/football/days";
import { FACTS, SPORTS } from "../../../src/components/three/football/sports";
import type { DayPart } from "../../../src/lib/dayparts";
import type { DayPhase } from "../../../src/lib/daylight";
import { lightAt, PAINTING, townOf } from "./light";
import { paintedLand } from "./painted";
import { poseIn, sayIn } from "./town";
import { placeFor } from "./Place";
import { specialAt } from "./seasons";
import { act, homeOf, treatsFor } from "./care";
import { call, type Reading, type Suggestion } from "./native";
import { goTo, hourAt, type Place, SOMEWHERE, townsOf } from "./places";
import { desk, GAMES, LEEDS, MARKETS, SKIES } from "./pretend";
import { clockTime, minuteOf, tripNow } from "./trips";
import "./desk.css";

/** The parts of the day, and for bed the time it is always asleep by. */
const TIMES: [DayPart | "bed", string][] = [["first", "First light"], ["morning", "Morning"], ["day", "Midday"], ["golden", "Golden hour"], ["dusk", "Sunset"], ["evening", "Evening"], ["night", "Night"], ["bed", "Asleep"]];
type Size = "large" | "wide" | "small";
const SIZES: [Size, string][] = [["large", "Big"], ["wide", "Wide"], ["small", "Small"]];
/** The same lines as res/drawable/ic_*.xml: white, with a soft edge so they show on snow. */
const LINE = {
  feed: "M12,21C7,19 3.5,14.5 3.5,10.5C3.5,8 5,6.5 7.5,6.6C9.3,6.7 10.8,7.4 12,7.4C13.2,7.4 14.7,6.7 16.5,6.6C19,6.5 20.5,8 20.5,10.5C20.5,14.5 17,19 12,21ZM12,7C12,5 13,3.5 15,3",
  play: "M12,3A9,9 0,1 0,12 21A9,9 0,1 0,12 3ZM3.5,9.5C9,12.1 15,12.1 20.5,9.5M3.5,14.5C9,11.9 15,11.9 20.5,14.5",
  chat: "M12,4C7,4 3.5,7 3.5,11C3.5,13.3 4.7,15.2 6.5,16.4L6,20L9.9,17.7C10.6,17.8 11.3,17.9 12,17.9C17,17.9 20.5,14.9 20.5,10.9C20.5,6.9 17,4 12,4Z",
  place: "M12,21C12,21 5,14.8 5,9.5A7,7 0,0 1,19 9.5C19,14.8 12,21 12,21ZM12,7.2A2.3,2.3 0,1 0,12 11.8A2.3,2.3 0,1 0,12 7.2Z",
  menu: "M7.5,4.8A2.7,2.7 0,1 0,7.5 10.2A2.7,2.7 0,1 0,7.5 4.8ZM16.5,4.8A2.7,2.7 0,1 0,16.5 10.2A2.7,2.7 0,1 0,16.5 4.8ZM7.5,13.8A2.7,2.7 0,1 0,7.5 19.2A2.7,2.7 0,1 0,7.5 13.8ZM16.5,13.8A2.7,2.7 0,1 0,16.5 19.2A2.7,2.7 0,1 0,16.5 13.8Z",
};
const ICONS = {
  close: <path fill="none" stroke="#16121D" strokeWidth="2.6" d="M5.5,5.5L18.5,18.5M18.5,5.5L5.5,18.5" />,
  more: <path fill="none" stroke="#16121D" strokeWidth="2.6" d="M7.7,5.5L14.2,12L7.7,18.5" />,
};
const Btn = ({ icon, label, onClick }: { icon: keyof typeof ICONS; label: string; onClick: () => void }) => <button className="wbtn" aria-label={label} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[icon]}</svg></button>;
const Pic = ({ icon, label, onClick }: { icon: keyof typeof LINE; label: string; onClick: () => void }) => (
  <button className="wicon" aria-label={label} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={LINE[icon]} stroke="#182444" strokeOpacity=".45" strokeWidth="4.2" /><path d={LINE[icon]} stroke="#fff" strokeWidth="2.1" /></svg></button>
);
/** What moves in the air: the phone's own files. */
const AIR = import.meta.glob<string>("../../android/app/src/main/res/drawable-nodpi/air_*.webp", { eager: true, query: "?inline", import: "default" });
const airOf = (kind: string) => Object.keys(AIR).filter((k) => k.includes(`air_${kind}_`)).sort().map((k) => AIR[k]);

export function Desk({ children }: { children: ReactNode }) {
  const g = useGame(), [, tick] = useState(0), again = () => tick((n) => n + 1);
  const [away, setAway] = useState(!!g.favourite); // looking at the home screen, not the app
  const [size, setSize] = useState<Size>("large"), [round, setRound] = useState(0);
  const go = (open: boolean, fini = 0, panel = "") => {
    Object.assign(desk, { fini, panel });
    setAway(!open);
    window.__finiEvent?.(open ? "open" : "pause");
    if (open) desk.town = ""; // the app is there now, and the widget follows it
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
  /** The town in front of you now, if there is one. */
  const seen = g.links[(away ? desk.shown : desk.looking) || g.favourite], town = townsOf(seen).find((t) => t.value === ((away && desk.town) || seen?.config.value)) ?? null;
  // To see the weather, look at one that is never out on an adventure.
  const watch = (what: "weather" | "investments" | "football" = desk.market ? "investments" : desk.match ? "football" : "weather", live = false) => {
    const who = desk.looking && desk.looking !== g.favourite && g.finis.includes(desk.looking) ? desk.looking : g.finis.find((f) => f !== g.favourite) ?? g.favourite;
    const stay = what === "weather" ? town : null; // the same town, whoever is there to see its weather
    if (stay && g.links[who]?.config.value !== stay.value) g.set({ links: { ...g.links, [who]: { source: "weather", config: goTo(g.links[who], stay) } } });
    else if (g.links[who]?.source !== what || (what === "football" && g.links[who].config.sport !== desk.sport)) g.set({ links: { ...g.links, [who]: { source: what, config: what === "weather" ? { value: LEEDS, label: "Leeds" } : what === "football" ? { value: "1", label: "Example FC", sport: desk.sport } : { holdings: [{ value: "EX", label: "Example", shares: 1 }] } } } });
    if (what !== "investments") desk.market = "";
    if (what !== "football") desk.match = "";
    if (what !== "weather") desk.sky = ""; else if (!live) desk.sky ||= "Clear";
    desk.shown = who === g.favourite ? 0 : who; // and on the home screen, when you go back there
    go(true, who);
    again();
  };
  /** Real weather somewhere else, on the widget or in the app, whichever is in front. */
  const send = (place: Place) => {
    const on = away ? desk.shown || g.favourite : desk.looking, who = [on, g.favourite, ...g.finis].find((f) => g.links[f]?.source === "weather") ?? on;
    Object.assign(desk, { sky: "", market: "", match: "", town: "", shown: who === g.favourite ? 0 : who });
    g.set({ links: { ...g.links, [who]: { source: "weather", config: goTo(g.links[who], place) } } });
    if (!away) go(true, who);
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
    Object.assign(desk, { widgets: 0, shown: 0, town: "", fini: 0, panel: "" });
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
          <Towns at={desk.market || desk.match ? "" : town?.value ?? ""} onGo={send} />
          <h2>Investments</h2>
          <div className="keys picks" role="group" aria-label="Investments">{Object.keys(MARKETS).map((s) => <button key={s} aria-pressed={desk.market === s} onClick={() => { desk.market = s; g.set({ woke: Math.floor(minute / 1440) }); watch("investments"); }}>{s}</button>)}</div>
          <h2>Sport</h2>
          <div className="keys picks" role="group" aria-label="Sport">{SPORTS.map((s) => <button key={s} aria-pressed={!!desk.match && desk.sport === s} onClick={() => { desk.sport = s; desk.match ||= "Match day"; watch("football"); }}>{FACTS[s].name}</button>)}</div>
          <div className="keys picks" role="group" aria-label="Kind of day">{Object.keys(GAMES).map((s) => <button key={s} aria-pressed={desk.match === s} onClick={() => { desk.match = s; g.set({ woke: Math.floor(minute / 1440) }); watch("football"); }}>{s}</button>)}</div>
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

/** Anywhere in the world: a few to press, or type one. */
function Towns({ at, onGo }: { at: string; onGo: (p: Place) => void }) {
  const [text, setText] = useState(""), [found, setFound] = useState<Suggestion[] | null>(null);
  useEffect(() => {
    if (text.trim().length < 2) { setFound(null); return; }
    let live = true;
    const t = setTimeout(() => call<Suggestion[]>("search", { source: "weather", q: text }).then((r) => { if (live) setFound(r); }, () => { if (live) setFound([]); }), 350);
    return () => { live = false; clearTimeout(t); };
  }, [text]);
  return (
    <>
      <h2>Weather there right now</h2>
      <div className="keys picks" role="group" aria-label="Places">{SOMEWHERE.map((p) => <button key={p.value} aria-pressed={at === p.value} onClick={() => onGo(p)}>{p.label}</button>)}</div>
      <input className="town" value={text} placeholder="Or type any town" aria-label="Any town" autoComplete="off" spellCheck={false} maxLength={80} onChange={(e) => setText(e.target.value)} />
      {found && <div className="keys picks">{found.map((f) => <button key={f.value} onClick={() => { onGo({ value: f.value, label: f.label }); setText(""); }}>{f.label}, {f.detail}</button>)}{!found.length && <p>Nothing by that name.</p>}</div>}
    </>
  );
}

function Widget({ size, now, open }: { size: Size; now: Date; open: (fini: number, panel: string) => void }) {
  const g = useGame(), [readings, setReadings] = useState<Record<string, Reading>>({}), [react, setReact] = useState<{ pose: string; line: string } | null>(null), [menu, setMenu] = useState(-1);
  const fini = desk.shown && g.finis.includes(desk.shown) ? desk.shown : g.favourite, own = g.links[fini] ?? { source: "daylight", config: {} }, sent = townsOf(own).find((t) => t.value === desk.town), link = sent ? { source: "weather", config: goTo(own, sent) } : own, about = `${fini} ${JSON.stringify(link)} ${desk.sky}${desk.market}${desk.match}`, r = readings[about] ?? null, minute = minuteOf(now), hour = hourAt(now, link, r), half = Math.floor(minute / 30);
  useEffect(() => { let live = true; void call<Reading>("read", { fini, ...link }).then((x) => { if (live) setReadings((all) => ({ ...all, [about]: x })); }); return () => { live = false; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [about, half]);
  useEffect(() => { if (!react) return; const t = setTimeout(() => setReact(null), 2600); return () => clearTimeout(t); }, [react]);

  const trip = fini === g.favourite ? tripNow(fini, minute, g.finis.length < 2 ? 0 : g.met, g.unwrapped) : null, away = trip?.state === "away";
  const packing = trip?.state === "packing", parcel = trip?.state === "back" && minute < trip.back + 180;
  const told = r?.warn ? null : away ? `Off exploring! Back about ${clockTime(trip.back)}.` : packing ? "I'm off on an adventure! Got my socks." : parcel ? "I'm home! I found something. Come and see!" : null;
  const night = (hour >= 23 || hour < 6) && !r?.warn && (r?.mood !== "thrilled" || !!r.sky), land = paintedLand(townOf(link)), pose = react?.pose ?? (r?.warn ? r.pose : away || packing ? "packed" : parcel ? "parcel" : !r ? "calm" : night ? "asleep" : poseIn(r.pose, land) || "calm");
  const phase = PAINTING[lightAt(now, link, g.links)], scene = sceneOf(link.source, r, land), air = airIn(scene, phase), light = lightIn(scene, phase), line = react?.line ?? told ?? (r ? sayIn(r.say, land) : "Ooh. Let me look.");
  const say = <button className="say" onClick={() => open(fini, "")}>{line}</button>;
  const words = (
    <button className="words" onClick={() => open(fini, "")}>
      {size !== "small" && <small>{away ? `${nameOf(fini)} is out` : r?.subject ? `${nameOf(fini)} · ${r.subject}` : link.config.label && link.source === "weather" ? `${nameOf(fini)} · ${link.config.label}` : nameOf(fini)}</small>}
      <b>{r?.headline ?? "Having a look"}</b>
      {size === "large" && <small>{r?.detail}</small>}
    </button>
  );
  const pat = () => { act({ do: "cuddle", fini }); setReact({ pose: "love", line: "Ooh. Left a bit." }); };
  const feed = () => { // Care.java
    const treat = treatsFor(homeOf(g.kept), fini).find((t) => t !== "picnic"), ate = !!treat && act({ do: "feed", fini, treat }).ok;
    setReact({ pose: ate ? "eat" : "happy", line: ate ? "Nom nom nom!" : treat ? "I'm full! Save it for later." : "The cupboard's empty! Come and see me." });
  };
  const per = size === "large" ? 6 : 4, pages = Math.ceil(g.finis.length / per), page = Math.min(menu, pages - 1);
  const next = townsOf(link)[(townsOf(link).findIndex((t) => t.value === link.config.value) + 1) % Math.max(1, townsOf(link).length)], place = townsOf(link).length > 1 && <Pic icon="place" label="Next place" onClick={() => { desk.town = next.value; desk.changed(); }} />;
  const fed = <Pic icon="feed" label="Feed" onClick={feed} />, pick = <Pic icon="menu" label="Choose another Finiboo" onClick={() => setMenu(0)} />;
  const body = <button className="pat" aria-label={`Pat ${nameOf(fini)}`} onClick={pat}><Frames key={fini} fini={fini} pose={pose} late={0} fast={!!react} /></button>;
  return (
    <section className={`widget ${size}${place ? " travels" : ""}`} aria-label="Finiboo widget">
      <svg width="0" height="0" className="light"><filter id="lit" colorInterpolationFilters="sRGB"><feColorMatrix values={light.map((x, i) => [0, 1, 2, 3, 4].map((k) => (k === i ? x : 0)).join(" ")).join(" ") + " 0 0 0 1 0"} /></filter></svg>
      <World source={link.source} scene={scene} light={light} reading={r} phase={phase} finds={g.out.slice(0, size === "large" ? 4 : 2)} seen={desk.count(0, g.out[0] ?? "")} />
      {air && <Air key={air} kind={air} />}
      {size === "large" ? <>{words}{say}<i className="tail" />{body}<div className="wicons">{fed}<Pic icon="play" label="Play" onClick={() => open(fini, "play")} /><Pic icon="chat" label="Chat" onClick={() => open(fini, "chat")} />{pick}</div>{place && <div className="wplace">{place}</div>}</>
        : size === "wide" ? <>{body}<div className="side"><div>{words}{say}</div><div className="wicons">{place}{fed}{pick}</div></div></> : <>{words}{body}<div className="wicons">{fed}{pick}</div>{place && <div className="wplace">{place}</div>}</>}
      {menu >= 0 && (
        <div className="picker">
          <div>{g.finis.slice(page * per, page * per + per).map((id) => <button key={id} aria-pressed={id === fini} onClick={() => { desk.shown = id === g.favourite ? 0 : id; desk.town = ""; setMenu(-1); setReact(null); }}><Frames fini={id} pose="happy" late={0} still />{nameOf(id)}</button>)}</div>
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
  return n ? <img src={all[k < n ? k : 2 * n - 2 - k] ?? all[0]} alt="" draggable={false} data-pose={desk.frames(fini, pose) ? pose : undefined} /> : <span className="waiting">Getting ready</span>;
}

function Air({ kind }: { kind: string }) {
  const all = airOf(kind), [i, setI] = useState(0);
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setInterval(() => setI((x) => x + 1), kind === "rain" ? 150 : 300); return () => clearInterval(t); }, [kind]);
  return <img className="air" src={all[i % all.length]} alt="" draggable={false} />;
}

// ---- World.java, for a canvas
const W = 1200, H = 800, STAND = 400, FEET = 696;
const sceneOf = (source: string, r: Reading | null, land: string | null) => {
  const place = placeFor(source);
  if (place === "meadow" && /^(clear|cloud|fog|rain|storm|tornado|snow|wind|hot|frost)$/.test(r?.sky ?? "")) return `${land ?? place}-${r!.sky}`;
  if (place === "meadow" && land) return `${land}-cloud`; // nothing heard from there yet
  if (place === "garden" && r?.pose === "tears") return "garden-bigdown";
  if (place === "garden" && /^(bigup|up|level|down|bigdown|rebound|swing|shut)$/.test(r?.pose ?? "")) return `${place}-${r!.pose}`;
  if (place === "pitch" && isFootball(r?.pose)) {
    const sport = r!.game?.sport ?? "soccer"; // only football has a photograph for every kind of day
    return sport === "soccer" ? `${place}-${r!.pose}` : `${sport}-${/loss/.test(r!.pose) ? "loss" : /win|playing/.test(r!.pose) ? "win" : "match"}`;
  }
  return place;
};
const airIn = (scene: string, phase: DayPhase) => (/-(rain|storm)$/.test(scene) ? "rain" : scene.endsWith("-snow") ? "snow" : phase === "day" || /-(cloud|fog|tornado|wind)$/.test(scene) ? "" : "glow");
const lightIn = (scene: string, phase: DayPhase) => {
  const by = phase === "night" && /^(pitch-(playing|bigwin|win|draw|loss|bigloss)|(gridiron|basketball|baseball|hockey)-(win|loss))$/.test(scene) ? [1.2, 1.18, 1.02] : scene.endsWith("-rain") ? [0.88, 0.94, 0.96] : /-(storm|tornado)$/.test(scene) ? [0.96, 0.84, 0.74] : scene.endsWith("-bigdown") ? [0.8, 0.78, 0.88] : scene.endsWith("-down") ? [0.92, 0.92, 0.95] : [1, 1, 1];
  return ({ day: [1, 1, 1], dusk: [1, 0.9, 0.86], night: [0.7, 0.74, 0.96] } as Record<DayPhase, number[]>)[phase].map((x, i) => x * by[i]);
};
const BEDS = [[112, 722, 276], [84, 668, 243], [222, 622, 214], [176, 590, 194], [578, 590, 192], [598, 656, 223]], SPOTS = [[168, 660, 250], [640, 655, 250], [282, 600, 190], [530, 596, 190]];

function World({ source, scene, light, reading: r, phase, finds, seen }: { source: string; scene: string; light: number[]; reading: Reading | null; phase: DayPhase; finds: string[]; seen: number }) {
  const at = useRef<HTMLCanvasElement>(null), place = placeFor(source), put = /-(storm|tornado)$/.test(scene) ? "" : finds.join(), hung = specialAt(clock()) === "lights";
  useLayoutEffect(() => {
    let live = true;
    const el = at.current!, w = (el.width = el.offsetWidth * 2), h = (el.height = el.offsetHeight * 2), c = el.getContext("2d")!, unit = Math.min(w, h) / 100;
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    c.fillStyle = phase === "night" ? "#33509a" : phase === "dusk" ? "#eda8b4" : "#8fd0f4";
    c.fillRect(0, 0, w, h);
    const v = place === "garden" ? r?.series.slice(-7) ?? [] : [], n = v.length, before = r?.series[r.series.length - n - 1], sorted = [3, 4, 2, 5, 1, 0];
    const beds = sorted.map((bed) => ({ bed, i: bed - 7 + n })).filter(({ i }) => i >= 0 && n > 1).map(({ bed, i }) => ({ bed, i, src: `/worlds/flower-${bed}${v[i] < (i ? v[i - 1] : before ?? v[i]) ? "-sad" : ""}.webp` }));
    void Promise.all([load(`/worlds/${scene}-${phase}.webp`), Promise.all(beds.map((b) => load(b.src))), Promise.all(put.split(",").map((id) => { const f = id && desk.frames(0, id); return f ? load(f[0]) : null; }))]).then(([b, flowers, things]) => {
      if (!live) return;
      const shape = w / h, wide = shape > 1.4;
      let high = wide ? 590 : shape > 0.95 ? 680 : H, across = high * shape;
      if (across > W) { across = W; high = W / shape; }
      const x0 = Math.max(0, Math.min(W - across, STAND - across * (wide ? 0.26 : 0.5))), y0 = Math.max(0, Math.min(H - high, FEET - high * 0.88)), k = w / across, lit = light.some((x) => x < 1) ? "url(#lit)" : "none";
      c.save();
      c.scale(k, k);
      c.translate(-x0, -y0);
      if (b) c.drawImage(b, 0, 0, W, H);
      if (place === "garden" && r && r.series.length > 7) {
        const m = r.series.slice(-22), lo = Math.min(...m), hi = Math.max(...m), glow = phase !== "day" || r.pose === "shut", top = y0 + high * (wide ? 0.04 : 0.25);
        const spot = (p: number, i: number) => [x0 + across * (-0.01 + (1.02 * i) / (m.length - 1)), top + high * 0.11 * (1 - (hi === lo ? 0.5 : (p - lo) / (hi - lo)))];
        c.strokeStyle = "#5a4a48cc"; c.lineWidth = 2.5; c.beginPath(); m.forEach((p, i) => { const [x, y] = spot(p, i); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke();
        const round = (x: number, y: number, q: number, a: string, z: string) => { const l = c.createRadialGradient(x, y, 0, x, y, q); l.addColorStop(0, a); l.addColorStop(1, z); return l; };
        m.forEach((p, i) => {
          const [x, y] = spot(p, i), last = i === m.length - 1, on = glow || last, q = last ? 17 : 11, cy = y + 5 + q;
          if (on) { c.fillStyle = round(x, cy, q * 3, "#ffc46a70", "#ffc46a00"); c.beginPath(); c.arc(x, cy, q * 3, 0, 7); c.fill(); }
          c.fillStyle = round(x - q * 0.25, cy - q * 0.3, q * 1.3, on ? "#fff6cf" : ["#ff99a8", "#ffe09e", "#b8a8ff"][i % 3], on ? "#ffb65c" : ["#e0708a", "#eab95c", "#8f7be0"][i % 3]);
          c.beginPath(); c.ellipse(x, cy, q, q * 0.92, 0, 0, 7); c.fill();
          c.fillStyle = "#5a4450"; c.fillRect(x - q * 0.36, y + 2, q * 0.72, 5);
        });
      }
      if (!/garden|pitch/.test(place) && hung) {
        const spans = wide ? 4 : 3, top = y0 + high * (wide ? 0.03 : 0.25), step = (across * 1.04) / spans / 20, sag = high * 0.075;
        const wire = Array.from({ length: spans * 20 + 1 }, (_, i) => { const u = (i % 20) / 20; return [x0 - across * 0.02 + step * i, top + sag * 4 * u * (1 - u)]; });
        c.strokeStyle = "#3f4a45"; c.lineWidth = 3; c.beginPath(); wire.forEach(([x, y]) => c.lineTo(x, y)); c.stroke();
        wire.forEach(([x, y], i) => {
          if (i % 4 !== 2) return;
          const colour = ["#ffd36b", "#ff8f8f", "#8fe0ff", "#a8f0a0", "#ffb0e0"][((i / 4) | 0) % 5];
          if (phase !== "day") { const l = c.createRadialGradient(x, y + 11, 0, x, y + 11, 40); l.addColorStop(0, colour + "90"); l.addColorStop(1, colour + "00"); c.fillStyle = l; c.beginPath(); c.arc(x, y + 11, 40, 0, 7); c.fill(); }
          c.fillStyle = colour; c.beginPath(); c.ellipse(x, y + 11, 9, 11, 0, 0, 7); c.fill();
        });
      }
      c.filter = lit;
      const lo = Math.min(...v), hi = Math.max(...v);
      beds.forEach(({ bed, i }, j) => { const f = flowers[j], [x, y, size] = BEDS[bed], q = (size / 250) * (0.75 + 0.75 * (hi === lo ? 0.5 : (v[i] - lo) / (hi - lo))); if (f) c.drawImage(f, x - 120 * q, y - 320 * q, 240 * q, 400 * q); });
      for (let i = Math.min(4, things.length) - 1; i >= 0; i--) { const q = things[i], [x, y, z] = SPOTS[i]; if (q) c.drawImage(q, x - z / 2, y - z, z, z); }
      c.restore();
      if (/^(win|bigwin|cake)$/.test(r?.pose ?? "")) for (let i = 0; i < 44; i++) { c.save(); c.translate(rnd() * w, rnd() * h * 0.85); const far = 0.5 + rnd() * 0.6; c.rotate(rnd() * 3); c.fillStyle = ["#ff7eb6", "#ffd84d", "#6fd3ff", "#8be08b", "#b79bff"][i % 5]; c.fillRect(0, 0, 2.6 * far * unit, 1.4 * far * unit); c.restore(); }
      if (phase === "dusk" && !/-(rain|storm|tornado|fog|bigdown)$/.test(scene)) { // low sun, so the grass is gold and not brown
        const sun = c.createLinearGradient(0, 0, 0, h);
        sun.addColorStop(0.1, "#ff9a5c00"); sun.addColorStop(0.5, "#ffa86052"); sun.addColorStop(1, "#ffb45c2e");
        c.fillStyle = sun; c.fillRect(0, 0, w, h);
      }
      const deep = phase === "dusk" ? "#4a2a6e" : phase === "night" ? "#182444" : "#1f5490", pale = /-(snow|fog|cloud|frost|tornado)$/.test(scene);
      const shade = wide ? c.createLinearGradient(w * 0.36, 0, w * 0.72, 0) : c.createLinearGradient(0, h * 0.44, 0, 0); // white words can be read over anything, even snow
      shade.addColorStop(0, `${deep}00`); shade.addColorStop(1, deep + (pale || wide ? "94" : "68"));
      c.fillStyle = shade; c.fillRect(0, 0, w, h);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, scene, phase, r, put, seen, hung]);
  return <canvas ref={at} className="world" aria-hidden="true" />;
}
