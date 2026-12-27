import { type CSSProperties, type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { ActorApi } from "./Actor";
import { CARE_LINE, inCrisis, reply } from "./chat";
import { ChooseScene } from "./ChooseScene";
import { FAMILY, rarity } from "./families";
import { byId, drawPack, HEARTS_PER_PACK, nameOf, NEXT_PACK, PACK, shelves, useGame } from "./game";
import { HomeScene, type Panel } from "./HomeScene";
import { call, care, type Cared, type Config, haptic, type Holding, inApp, type Link, onNative, pinWidget, type Reading, status, type Status, type Suggestion } from "./native";
import { PackScene } from "./PackScene";
import { phaseFor } from "./Place";
import { photograph } from "./shooter";
import { music, pauseSound, setQuiet, sound, speak } from "./sound";
import { openStudio } from "./studio";
import { about, type Source, sourceOf, SOURCES } from "./sources";

type Screen = "age" | "young" | "pack" | "choose" | "link" | "pin" | "home";
const NO_LINK: Link = { source: "daylight", config: {} };

export function App() {
  const g = useGame();
  const [phone, setPhone] = useState<Status>(status);
  const [screen, setScreen] = useState<Screen>(() => (!g.adult ? "age" : !g.finis.length ? "pack" : !g.favourite ? "choose" : "home"));
  const [showing, setShowing] = useState(() => phone.fini || g.favourite);
  const [panel, setPanel] = useState<Panel>((phone.panel as Panel) || "");
  const [sheet, setSheet] = useState<"" | "finis" | "settings">("");
  const [linking, setLinking] = useState<Source | null>(null);
  const [say, setSay] = useState("");
  const [pack, setPack] = useState<number[]>(() => (g.finis.length ? [] : drawPack([], PACK)));
  const [card, setCard] = useState({ step: -1, up: false });
  const [picked, setPicked] = useState(0);
  const [readings, setReadings] = useState<Record<string, Reading>>({});
  const [cared, setCared] = useState<Cared | null>(null);
  const [rally, setRally] = useState<{ n: number; over: boolean } | null>(null);
  const actor = useRef<ActorApi | null>(null);

  const link = g.links[showing] ?? NO_LINK, reading = readings[showing] ?? null, name = nameOf(showing, g.names);
  const mood = reading?.mood ?? "happy", night = phaseFor(new Date().getHours()) === "night";
  const packsReady = Math.min(Math.floor((cared?.all ?? phone.hearts) / HEARTS_PER_PACK) - g.opened, Math.ceil((30 - g.finis.length) / NEXT_PACK));

  const speaking = useRef<ReturnType<typeof setTimeout>>();
  const talk = useCallback((text: string, hold = 4200) => {
    clearTimeout(speaking.current);
    setSay(text);
    if (!text) return;
    const m = mood === "sad" || mood === "poorly" ? "sad" : mood === "calm" || mood === "sleepy" ? "calm" : "happy";
    speak(text, showing || 1, m);
    if (hold) speaking.current = setTimeout(() => setSay(""), hold + text.length * 45);
  }, [showing, mood]);

  // ---- the phone around us
  useEffect(() => onNative((what) => {
    const s = status();
    setPhone(s);
    if (what === "resume" || what === "open") {
      useGame.getState().reload();
      if (s.fini && useGame.getState().favourite) { setShowing(s.fini); setScreen("home"); setSheet(""); }
      if (s.panel) setPanel(s.panel as Panel);
      setFresh((n) => n + 1);
    }
  }), []);
  useEffect(() => {
    window.__finiBack = () => {
      if (linking) { setLinking(null); return true; }
      if (sheet) { setSheet(""); return true; }
      if (panel && screen === "home") { setPanel(""); return true; }
      if (screen === "link" && g.links[showing]) { setScreen("home"); return true; }
      return false;
    };
  }, [linking, sheet, panel, screen, showing, g.links]);
  useEffect(() => setQuiet(g.quiet), [g.quiet]);
  useEffect(() => { if (!g.quiet && screen !== "age") return music(night); }, [night, g.quiet, screen]);
  useEffect(() => {
    const f = () => { if (document.hidden) pauseSound(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  // ---- looking at the world
  const [fresh, setFresh] = useState(0);
  const key = JSON.stringify(link);
  useEffect(() => {
    if (!showing || screen === "pack" || screen === "choose") return;
    let live = true;
    const look = () => call<Reading>("read", { fini: showing, ...(JSON.parse(key) as Link) }).then((r) => {
      if (!live) return;
      setReadings((all) => ({ ...all, [showing]: r }));
      return r;
    }).catch(() => undefined);
    void look().then((r) => { if (live && r && screen === "home") talk(r.say); });
    const every = setInterval(() => void look(), 10 * 60_000);
    return () => { live = false; clearInterval(every); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, key, screen, fresh]);
  useEffect(() => { if (showing) setCared(care(showing, "")); }, [showing, fresh]);

  // Widget pictures: the favourite first.
  useEffect(() => {
    if (!g.favourite || screen === "pack") return;
    const t = setTimeout(() => void photograph([...new Set([g.favourite, ...g.finis])].map((fini) => ({ fini, source: (g.links[fini] ?? NO_LINK).source, now: readings[fini]?.pose })), () => g.set({})), 1200); // saving again redraws the widget
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.favourite, g.finis.length, screen === "pack"]);

  // ---- opening packs
  function nextCard() {
    if (card.step < 0) return;
    if (!card.up) { setCard({ ...card, up: true }); return; }
    sound.swish();
    haptic("click");
    if (card.step + 1 < pack.length) { setCard({ step: card.step + 1, up: false }); return; }
    const first = !g.finis.length;
    g.set({ finis: [...g.finis, ...pack], opened: first ? 0 : g.opened + 1 });
    setCard({ step: -1, up: false });
    if (first) setScreen("choose");
    else { setPack([]); setScreen("home"); setSheet("finis"); }
  }
  function choose() {
    g.set({ favourite: picked });
    setShowing(picked);
    haptic("heavy");
    sound.cheer();
    setScreen("link");
  }
  function anotherPack() {
    setPack(drawPack(g.finis, NEXT_PACK));
    setSheet("");
    setCard({ step: -1, up: false });
    setScreen("pack");
  }

  function setLink(source: string, config: Config) {
    g.set({ links: { ...g.links, [showing]: { source, config } } });
    setReadings(({ [showing]: _, ...rest }) => rest);
    setLinking(null);
    haptic("click");
    setScreen(status().widgets === 0 && !g.links[showing] && status().canPin ? "pin" : "home");
  }

  const cardFini = card.step >= 0 ? byId.get(pack[card.step]) : undefined;
  const space = { "--top": `${phone.top}px`, "--bottom": `${phone.bottom}px`, "--keys": `${Math.max(0, phone.keyboard - phone.bottom)}px` } as CSSProperties;
  const at = screen === "pack" ? "pack" : screen === "choose" ? "choose" : "home";

  return (
    <div className="app" style={space} data-screen={screen} data-night={night}>
      <Canvas flat shadows="soft" resize={{ offsetSize: true }} dpr={[1, 1.75]} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ position: [0, 1.5, 6.6], fov: 40 }} onCreated={({ gl }) => openStudio(gl)}>
        {screen !== "age" && screen !== "young" && (at === "pack" ? (
          <PackScene key={pack.join()} ids={pack} step={card.step} up={card.up} onOpen={() => setCard({ step: 0, up: false })} onTap={nextCard} say={setSay} />
        ) : at === "choose" ? (
          <ChooseScene ids={g.finis} picked={picked} onPick={setPicked} />
        ) : (
          <HomeScene fini={showing} mood={mood} source={link.source} sky={reading?.sky ?? ""} series={reading?.series ?? NONE} panel={screen === "home" ? panel : ""} lift={screen === "link" ? 0.25 : screen === "pin" ? 0.14 : 0} actor={actor}
            onStroke={() => setCared(care(showing, "stroke"))}
            onFeed={(what) => {
              const c = care(showing, "feed");
              setCared(c);
              setTimeout(() => talk(c.earned < 0 ? "I'm full to the ears. Save it for later?" : FED[what]), c.earned < 0 ? 0 : 2300);
              return c.earned >= 0;
            }}
            onRally={(n, over) => {
              setRally({ n, over });
              if (!over) return;
              setCared(care(showing, "play", Math.ceil(n / 3)));
              if (n > g.best) g.set({ best: n });
              talk(n > g.best && n > 2 ? `${n}! That's our best EVER!` : n > 9 ? `${n}! I need a lie down.` : n > 2 ? `${n}! Again. Again!` : "Tap it when the ring gets small!");
            }} />
        ))}
        {at === "home" && <Follow actor={actor} />}
        <Ready />
      </Canvas>

      {(screen === "age" || screen === "young") && (
        <section className="cover">
          <h1 className="logo">fini</h1>
          {screen === "age" ? (
            <>
              <p>A small creature for your home screen. It cares about whatever you care about.</p>
              <button className="go" onClick={() => { sound.tap(); g.set({ adult: true }); setScreen(g.finis.length ? "home" : "pack"); }}>I'm 16 or over</button>
              <button className="quiet" onClick={() => setScreen("young")}>I'm under 16</button>
            </>
          ) : (
            <>
              <p>This one is for people aged 16 and over. Come and find us when you're older. We'll keep a pack for you.</p>
              <button className="quiet" onClick={() => setScreen("age")}>Back</button>
            </>
          )}
        </section>
      )}

      {screen === "pack" && (
        <section className="foot">
          {card.step < 0 ? <h1 key="rip">{say || "Rip it open"}</h1> : !card.up ? <h1 key={`t${card.step}`}>Tap to turn it over</h1> : cardFini && (
            <div key={card.step} className="reveal">
              <b className={`rare r-${rarity(cardFini).id}`}>{rarity(cardFini).label}</b>
              <button className="go" onClick={nextCard}>{card.step + 1 < pack.length ? "Next card" : g.finis.length ? "Take them home" : "Meet them all"}</button>
            </div>
          )}
          {card.step >= 0 && <div className="dots" aria-label={`Card ${card.step + 1} of ${pack.length}`}>{pack.map((id, i) => <i key={id} className={i < card.step || (i === card.step && card.up) ? "on" : ""} />)}</div>}
        </section>
      )}

      {screen === "choose" && (
        <>
          <header className="head"><h1>{picked ? `${nameOf(picked)}?` : "Who's your favourite?"}</h1><p>{picked ? `${FAMILY[byId.get(picked)!.family].name} · ${byId.get(picked)!.clan}` : "They'll live on your home screen. You keep them all."}</p></header>
          <section className="foot"><button className="go" disabled={!picked} onClick={choose}>{picked ? `Yes, ${nameOf(picked)}` : "Tap a Fini"}</button></section>
        </>
      )}

      {at === "home" && say && screen !== "link" && <p className="bubble" key={say} role="status">{say}</p>}

      {screen === "link" && (
        <Sheet title={`What should ${name} care about?`} onClose={g.links[showing] ? () => setScreen("home") : undefined}>
          <div className="sources">
            {SOURCES.map((s) => (
              <button key={s.id} aria-pressed={link.source === s.id && !!g.links[showing]} onClick={() => { sound.tap(); if (s.ask) setLinking(s); else setLink(s.id, {}); }}>
                <span aria-hidden="true">{s.icon}</span><b>{s.name}</b><small>{s.blurb}</small>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {linking && <Ask source={linking} old={link.source === linking.id ? link.config : {}} onBack={() => setLinking(null)} onDone={(c) => setLink(linking.id, c)} />}

      {screen === "pin" && (
        <section className="foot card">
          <h1>Put {name} on your home screen</h1>
          <p>That's where {name} lives. The big size has room for the most.</p>
          <button className="go" onClick={() => { pinWidget(); setScreen("home"); }}>Add the widget</button>
          <button className="quiet" onClick={() => setScreen("home")}>Later</button>
        </section>
      )}

      {screen === "home" && (
        <>
          <header className="bar">
            <button className="who" onClick={() => { sound.tap(); setSheet("finis"); }} aria-label="Your collection"><b>{name}</b><Hearts cared={cared} /></button>
            {packsReady > 0 && <button className="gift" onClick={() => { sound.cheer(); anotherPack(); }}>New pack!</button>}
            <button className="round" aria-label="Settings" onClick={() => { sound.tap(); setSheet("settings"); }}><Icon d="M4 7h10M18 7h2M4 17h2M10 17h10M16 7a2 2 0 1 0 0-.01M8 17a2 2 0 1 0 0-.01" /></button>
          </header>
          {panel !== "chat" && panel !== "play" && (
            <button className="fact" onClick={() => { sound.tap(); setScreen("link"); }}>
              <span aria-hidden="true">{sourceOf(link.source).icon}</span>
              <span><b>{reading ? reading.headline : "Having a look"}</b><small>{reading ? [reading.subject, reading.detail].filter(Boolean).join(" · ") : about(link.source, link.config)}</small></span>
              <em>Change</em>
            </button>
          )}
          {panel === "play" && <div className="score"><b key={rally?.n ?? 0}>{rally?.n ?? 0}</b><small>{g.best ? `Best ${g.best}` : "Tap the ball"}</small></div>}
          {panel === "feed" && <p className="tip">{cared && cared.full >= 5 ? `${name} is full. Come back in a few hours.` : `Drag a snack to ${name}`}</p>}
          {panel === "chat" && <Chat key={showing} name={name} reading={reading} full={cared?.full ?? 2} hearts={cared?.hearts ?? 0} online={phone.chat} onSay={talk} actor={actor} />}
          {!(panel === "chat" && phone.keyboard > 0) && (
            <nav className="dock">
              {([["feed", "Feed", "M12 21C7 19 3.5 14.5 3.5 10.5 3.5 8 5 6.5 7.5 6.6 9.300 6.700 10.800 7.400 12 7.400S14.700 6.700 16.500 6.600C19 6.500 20.500 8 20.500 10.500 20.500 14.500 17 19 12 21ZM12 7C12 5 13 3.500 15 3"], ["play", "Play", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.500 9.500c5.500 2.600 11.500 2.600 17 0M3.500 14.500c5.500-2.600 11.500-2.600 17 0"], ["chat", "Chat", "M12 4C7 4 3.500 7 3.500 11c0 2.300 1.200 4.200 3 5.400L6 20l3.900-2.300c.7.100 1.400.200 2.100.200 5 0 8.500-3 8.500-7S17 4 12 4Z"]] as const).map(([id, label, d]) => (
                <button key={id} aria-pressed={panel === id} onClick={() => { sound.tap(); haptic("tick"); setRally(null); setPanel(panel === id ? "" : id); }}><Icon d={d} />{label}</button>
              ))}
            </nav>
          )}
        </>
      )}

      {sheet === "finis" && (
        <Collection showing={showing} hearts={cared?.all ?? 0} onClose={() => setSheet("")} onShow={(id) => { setShowing(id); setPanel(""); setSheet(""); sound.swish(); }} onOpen={packsReady > 0 ? anotherPack : undefined} />
      )}
      {sheet === "settings" && (
        <Sheet title="Settings" onClose={() => setSheet("")}>
          {phone.canPin && <button className="row" onClick={pinWidget}><b>Add a widget</b><small>{phone.widgets ? `You have ${phone.widgets}` : "Put your Fini on the home screen"}</small></button>}
          <label className="row"><b>Sound</b><input type="checkbox" role="switch" checked={!g.quiet} onChange={(e) => g.set({ quiet: !e.target.checked })} /></label>
          <label className="row"><b>Moving widget</b><small>Turn off to save a little battery</small><input type="checkbox" role="switch" checked={!g.still} onChange={(e) => g.set({ still: !e.target.checked })} /></label>
          {g.told.length > 0 && <button className="row" onClick={() => g.set({ told: [] })}><b>Forget what I've said</b><small>{g.told.length} {g.told.length === 1 ? "thing" : "things"} remembered, only on this phone</small></button>}
          <p className="fine">Weather by Open-Meteo.com. Football by TheSportsDB.com. Prices can be delayed and are not advice. Not connected with Steam or Chess.com.</p>
          <p className="fine">If things ever feel too much, a person can help. In the UK and Ireland, call Samaritans free on 116 123, any time.</p>
        </Sheet>
      )}
      {!inApp && <span className="demo">Browser preview: made-up readings</span>}
    </div>
  );
}
const NONE: number[] = [];
const FED = { strawberry: "Strawberry! It's in my ears!", cookie: "Crumbs are just tiny biscuits.", cupcake: "I ate the paper. Was that wrong?" };

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

const Hearts = ({ cared }: { cared: Cared | null }) => (
  <span className="hearts" key={cared?.hearts}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.500 2.500 12 2.500 8.400A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.400C21.500 12 19 15.500 12 21Z" fill="currentColor" /></svg>{cared?.hearts ?? 0}</span>
);

function Sheet({ title, onClose, children, className = "" }: { title: string; onClose?: () => void; children: ReactNode; className?: string }) {
  return (
    <section className={`sheet ${className}`} role="dialog" aria-label={title}>
      <div className="sheet__top"><h1>{title}</h1>{onClose && <button className="round" aria-label="Close" onClick={() => { sound.tap(); onClose(); }}><Icon d="M6 6l12 12M18 6L6 18" /></button>}</div>
      <div className="sheet__body">{children}</div>
    </section>
  );
}

/** Pulls the speech bubble along above the Fini's head. */
function Follow({ actor }: { actor: React.MutableRefObject<ActorApi | null> }) {
  const { camera, gl } = useThree(), v = useMemo(() => new Vector3(), []);
  useFrame(() => {
    if (!actor.current) return;
    actor.current.top(v).project(camera);
    document.documentElement.style.setProperty("--head", `${Math.round((1 - v.y) * 0.5 * gl.domElement.clientHeight)}px`);
  });
  return null;
}
/** Lets tests know something has been drawn. */
function Ready() {
  const n = useRef(0);
  useFrame(() => { if (++n.current === 5) document.documentElement.dataset.ready = "1"; });
  return null;
}

function Collection({ showing, hearts, onClose, onShow, onOpen }: { showing: number; hearts: number; onClose: () => void; onShow: (id: number) => void; onOpen?: () => void }) {
  const g = useGame(), [by, setBy] = useState<"family" | "clan">("family"), [only, setOnly] = useState(false), [chosen, setChosen] = useState(showing);
  const list = shelves(by).filter((s) => !only || s.have), f = byId.get(chosen)!, link = g.links[chosen] ?? NO_LINK, [name, setName] = useState(nameOf(chosen, g.names));
  const pick = (id: number) => { sound.tap(); setChosen(id); setName(nameOf(id, g.names)); };
  const rename = () => { const n = name.trim().slice(0, 16); const { [chosen]: _, ...rest } = g.names; g.set({ names: n && n !== f.name ? { ...rest, [chosen]: n } : rest }); if (!n) setName(f.name); };
  return (
    <Sheet title="Your Finis" className="tall" onClose={onClose}>
      <div className="chosen" style={{ "--c": FAMILY[f.family].color } as CSSProperties}>
        <Portrait id={chosen} />
        <div>
          <input value={name} aria-label="Name" maxLength={16} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
          <small>{FAMILY[f.family].name} · {f.clan}<br />{sourceOf(link.source).icon} {about(link.source, link.config)}</small>
          <div className="pair">
            <button className="go small" onClick={() => onShow(chosen)}>Visit</button>
            <button className="go small pale" disabled={g.favourite === chosen} onClick={() => { sound.cheer(); haptic("click"); g.set({ favourite: chosen }); }}>{g.favourite === chosen ? "Your favourite" : "Make favourite"}</button>
          </div>
        </div>
      </div>
      {onOpen ? <button className="go" onClick={onOpen}>Open your new pack</button> : g.finis.length < 30 && (
        <div className="next"><progress max={HEARTS_PER_PACK} value={hearts - g.opened * HEARTS_PER_PACK} /><small>{Math.max(0, HEARTS_PER_PACK * (g.opened + 1) - hearts)} hearts to your next pack</small></div>
      )}
      <div className="sort">
        <div role="group" aria-label="Group by">
          {(["family", "clan"] as const).map((k) => <button key={k} aria-pressed={by === k} onClick={() => { sound.tap(); setBy(k); }}>{k === "family" ? "Family" : "Clan"}</button>)}
        </div>
        <button aria-pressed={only} onClick={() => { sound.tap(); setOnly(!only); }}>Only mine</button>
      </div>
      {list.map((s) => (
        <section key={s.key} className="shelf" style={{ "--c": s.colour } as CSSProperties}>
          <h2>{s.title}{by === "clan" && <small> {FAMILY[s.clans[0].finis[0].family].name}</small>}<span>{s.have} of {s.clans.reduce((n, c) => n + c.finis.length, 0)}</span></h2>
          <div className="cells">
            {s.clans.flatMap((c) => c.finis.filter((x) => !only || g.finis.includes(x.tokenId)).map((x) => {
              const mine = g.finis.includes(x.tokenId);
              return (
                <button key={x.tokenId} disabled={!mine} aria-pressed={chosen === x.tokenId} onClick={() => pick(x.tokenId)}>
                  {mine ? <Portrait id={x.tokenId} /> : <span className="missing" aria-hidden="true">?</span>}
                  <b>{mine ? nameOf(x.tokenId, g.names) : "Not met yet"}</b>{by === "family" && <small>{c.clan}</small>}
                  {g.favourite === x.tokenId && <i aria-label="Favourite"><svg viewBox="0 0 24 24"><path d="M12 21C5 15.500 2.500 12 2.500 8.400A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.400C21.500 12 19 15.500 12 21Z" fill="currentColor" /></svg></i>}
                </button>
              );
            }))}
          </div>
        </section>
      ))}
    </Sheet>
  );
}
/** A still of a Fini, taken once and kept while the app is open. */
function Portrait({ id }: { id: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    void import("./portrait").then((m) => m.portrait(id)).then((s) => { if (live) setSrc(s); }, () => {});
    return () => { live = false; };
  }, [id]);
  return src ? <img src={src} alt="" /> : <span className="missing" aria-hidden="true" />;
}

function Ask({ source, old, onBack, onDone }: { source: Source; old: Config; onBack: () => void; onDone: (c: Config) => void }) {
  const [text, setText] = useState(source.kind === "holdings" ? "" : source.kind === "text" ? old.value ?? "" : old.label ?? ""), [day, setDay] = useState(source.kind === "date" ? old.value ?? "" : "");
  const [found, setFound] = useState<Suggestion[] | null>(null), [bad, setBad] = useState(""), [own, setOwn] = useState<Holding[]>(old.holdings ?? []);
  const searching = source.kind === "search" || source.kind === "holdings";
  useEffect(() => {
    setBad("");
    if (!searching || text.trim().length < 2) { setFound(null); return; }
    let live = true;
    const t = setTimeout(() => call<Suggestion[]>("search", { source: source.id, q: text }).then((r) => { if (live) setFound(r); }, () => { if (live) { setFound(null); setBad("Couldn't look that up. Are you online?"); } }), 350);
    return () => { live = false; clearTimeout(t); };
  }, [text, searching, source.id]);
  function done(e: FormEvent) {
    e.preventDefault();
    if (source.kind === "text" && text.trim()) onDone({ value: text.trim(), label: "" });
    else if (source.kind === "date" && day) onDone({ value: day, label: text.trim() });
    else if (source.kind === "holdings" && own.length) onDone({ holdings: own.map((h) => ({ ...h, shares: h.shares > 0 ? h.shares : 1 })) });
  }
  const ready = source.kind === "text" ? !!text.trim() : source.kind === "date" ? !!day : own.length > 0;
  return (
    <Sheet title={source.ask!} className="tall" onClose={onBack}>
      <form className="ask" onSubmit={done}>
        {own.map((h, i) => (
          <div className="own" key={h.value}><b>{h.label}</b>
            <label>Shares<input type="number" inputMode="decimal" min="0" step="any" value={h.shares || ""} onChange={(e) => setOwn(own.map((x, k) => (k === i ? { ...x, shares: Number(e.target.value) } : x)))} /></label>
            <button type="button" className="round" aria-label={`Remove ${h.label}`} onClick={() => setOwn(own.filter((_, k) => k !== i))}><Icon d="M6 6l12 12M18 6L6 18" /></button></div>
        ))}
        {!(source.kind === "holdings" && own.length >= 12) && <input className="big" autoFocus value={text} placeholder={source.hint} aria-label={source.ask} autoComplete="off" autoCapitalize={source.kind === "text" ? "none" : "words"} spellCheck={false} maxLength={80} onChange={(e) => setText(e.target.value)} />}
        {source.kind === "date" && <label className="when">When is it?<input className="big" type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>}
        {bad && <p className="fine" role="alert">{bad}</p>}
        {found && (found.length ? (
          <ul className="found">{found.map((f) => (
            <li key={f.value}><button type="button" onClick={() => {
              sound.tap();
              if (source.kind === "search") return onDone({ value: f.value, label: f.label });
              if (!own.some((h) => h.value === f.value)) setOwn([...own, { value: f.value, label: f.label, shares: 1 }]);
              setText("");
            }}><b>{f.label}</b><small>{f.detail}</small></button></li>
          ))}</ul>
        ) : <p className="fine">Nothing by that name. Try another spelling.</p>)}
        {source.kind !== "search" && <button className="go" disabled={!ready}>That's it</button>}
        {source.note && <p className="fine">{source.note}</p>}
      </form>
    </Sheet>
  );
}

type Line = { me: boolean; text: string; help?: boolean };
function Chat({ name, reading, full, hearts, online, onSay, actor }: { name: string; reading: Reading | null; full: number; hearts: number; online: boolean; onSay: (s: string, hold?: number) => void; actor: React.MutableRefObject<ActorApi | null> }) {
  const g = useGame(), [lines, setLines] = useState<Line[]>([]), [text, setText] = useState(""), [thinking, setThinking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { onSay("What shall we talk about?"); /* once, on opening */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [lines, thinking]);
  async function send(e?: FormEvent, quick?: string) {
    e?.preventDefault();
    const said = (quick ?? text).trim().slice(0, 200);
    if (!said || thinking) return;
    setText("");
    haptic("tick");
    const so = [...lines, { me: true, text: said }];
    if (inCrisis(said)) { // never a joke, never a babble, never sent anywhere
      actor.current?.face("calm", 6000);
      onSay("");
      setLines([...so, { me: false, text: CARE_LINE, help: true }]);
      return;
    }
    setLines(so);
    setThinking(true);
    const t = { name, reading, told: g.told, full, hour: new Date().getHours(), hearts };
    const own = reply(said, t);
    let answer = own.text;
    if (online) {
      try {
        answer = await call<string>("chat", { name, mood: reading?.mood ?? "happy", subject: reading?.subject ?? "", headline: reading?.headline ?? "", told: g.told.slice(-8), history: so.slice(-8).filter((l) => !l.help).map((l) => ({ me: l.me, text: l.text })) });
      } catch { /* the phone's own answer will do */ }
    } else await new Promise((r) => setTimeout(r, 500 + own.text.length * 9));
    if (own.remember && !g.told.includes(own.remember)) g.set({ told: [...g.told, own.remember].slice(-20) });
    setThinking(false);
    setLines([...so, { me: false, text: answer }]);
    actor.current?.boing(0.22);
    actor.current?.face("happy", 1500);
    onSay(answer);
  }
  return (
    <section className="chat">
      <div className="lines" aria-live="polite">
        {lines.map((l, i) => (l.help ? (
          <div key={i} className="help"><p>{l.text}</p><a href="tel:116123">Call Samaritans, 116 123</a><small>Free, day and night, in the UK and Ireland. If you're in danger now, call 999.</small><a href="https://findahelpline.com">Help in other countries</a></div>
        ) : <p key={i} className={l.me ? "me" : ""}>{l.text}</p>))}
        {thinking && <p className="dotty" aria-label={`${name} is thinking`}><i /><i /><i /></p>}
        <div ref={end} />
      </div>
      {!lines.length && <div className="quick">{["How are you?", "What's happening?", "Tell me a joke"].map((q) => <button key={q} onClick={() => void send(undefined, q)}>{q}</button>)}</div>}
      <form onSubmit={(e) => void send(e)}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Say something to ${name}`} aria-label={`Say something to ${name}`} maxLength={200} enterKeyHint="send" autoComplete="off" />
        <button className="round" aria-label="Send" disabled={!text.trim()}><Icon d="M12 19V5M6 11l6-6 6 6" /></button>
      </form>
    </section>
  );
}
