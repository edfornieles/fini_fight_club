import { type CSSProperties, type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { ActorApi } from "./Actor";
import { CARE_LINE, inCrisis, notMySky, reply } from "./chat";
import { type Town, twice } from "./forecast";
import { asPretended } from "./pretendWeather";
import { aboutSky, type Before, type Said, weatherAnswer } from "./weatherTalk";
import { ChooseScene } from "./ChooseScene";
import { FAMILY, rarity } from "./families";
import { type BallId, BALLS, nextBall, won } from "./balls";
import type { BallNews } from "./BallGame";
import { clock, jump } from "./clock";
import { desk } from "./pretend";
import { ROOM } from "./Found";
import { byId, drawPack, everyone, nameOf, NEXT_PACK, PACK, PACK_STARS, useGame } from "./game";
import { HomeScene, lifeFor, type Panel } from "./HomeScene";
import { act, catchUp, closeness, feed, fullness, giftNow, homeOf, hungry, starsOf, type Treat, treatsFor } from "./care";
import { callIt, cameBack, canSignIn, choose as chooseFavourite, packFromAccount, sync } from "./member";
import { Star, Today, TreatPictures } from "./Today";
import { SignIn } from "./SignIn";
import { ease, firstSharp, SHARP } from "./ease";
import { countOnce, countOpen, setCounted } from "./totals";
import { PANTRY_SNACKS } from "../../../src/game/energy";
import { dayOf } from "../../../src/world/home";
import { addStickers, call, type Config, doneOutside, haptic, type Holding, inApp, type Link, onNative, pinWidget, type Reading, status, type Status, type Suggestion } from "./native";
import { LOGO } from "./logo";
import type { RipApi } from "../../../src/components/home/RipPack";
import { onTheWay, useComing } from "./coming";
import { ahead, drop, goTo, hourAt, readingKey, type Place, SOMEWHERE, townsOf } from "./places";
import { PackScene } from "./PackScene";
import { arrange, type Slot, type Sort } from "../../../src/components/cards/arrange";
import { Binder } from "../../../src/components/cards/Binder";
import { CardOpen } from "../../../src/components/cards/CardOpen";
import { useFiniNames } from "../../../src/state/finiNamesStore";
import { isDark } from "../../../src/lib/dayparts";
import { yearAt } from "./seasons";
import { lightAt } from "./light";
import type { Sleep } from "./bedtime";
import { isPose, type Pose, withBall } from "./props";
import { FACTS } from "../../../src/components/three/football/sports";
import { findPhoto, photograph, photographFinds } from "./shooter";
import { music, pauseSound, setQuiet, sound, speak } from "./sound";
import { remark as opinion } from "./taste";
import { openStudio } from "./studio";
import { about, type Source, sourceOf, OFFERED, STORE } from "./sources";
import { ours, withOthers } from "./teams";
import { chooseFind, clockTime, type FindId, FIND_IDS, FINDS, minuteOf, tripNow } from "./trips";
import { ASIDES, type Bond, BOND, bondOf, chatter, guestOf, RIVALS, SHY, slot } from "./visits";

type Screen = "age" | "young" | "pack" | "choose" | "link" | "pin" | "home";
/** An iPhone app can't put its own widget on the home screen. */
const BY_HAND = "Hold an empty part of your home screen, tap Edit, then Add Widget, and search for Finiboo. The big size has room for the most.";
const NO_LINK: Link = { source: "daylight", config: {} };
// The website's cards ask its own list what everyone is called.
const called = () => useFiniNames.setState({ namesByToken: useGame.getState().names });
called();
useGame.subscribe((now, was) => { if (now.names !== was.names) called(); });

/** The app opens on the town the widget is looking at, whether the widget opened it or its own icon did. */
function follow(s: Status) {
  const { links, set } = useGame.getState(), who = s.fini || s.about || 0, there = s.town ? townsOf(links[who]).find((t) => t.value === s.town) : undefined;
  if (there && links[who].config.value !== s.town) set({ links: { ...links, [who]: { source: "weather", config: goTo(links[who], there) } } });
}

export function App() {
  const g = useGame();
  const [from] = useState(firstSharp), [sharp, setSharp] = useState(SHARP[from]);
  const [asleep, setAsleep] = useState(false); // out of sight, so draw nothing
  const [phone, setPhone] = useState<Status>(status);
  const [screen, setScreen] = useState<Screen>(() => (!g.adult ? "age" : !g.finis.length ? "pack" : !g.favourite ? "choose" : "home"));
  const [wanted, setShowing] = useState(() => phone.fini || g.favourite);
  const [panel, setPanel] = useState<Panel>((phone.panel as Panel) || "");
  const [sheet, setSheet] = useState<"" | "finis" | "finds" | "settings" | "today" | "signin">("");
  const [linking, setLinking] = useState<Source | null>(null);
  const [say, setSay] = useState("");
  const [pack, setPack] = useState<number[]>(() => (g.finis.length ? [] : drawPack([], PACK)));
  const [card, setCard] = useState({ step: -1, up: false });
  const [picked, setPicked] = useState(0);
  const [readings, setReadings] = useState<Record<string, Reading>>({});
  const [rally, setRally] = useState<(BallNews & { best: boolean; prize?: string }) | null>(null);
  const [gift, setGift] = useState<{ find: FindId | null; treats: Treat[] } | null>(null);
  const [aside, setAside] = useState(""); // what the visitor is saying
  const [fresh, setFresh] = useState(0); // counts the times to look at everything again
  const sealed = useRef<RipApi>(null), actor = useRef<ActorApi | null>(null), guestActor = useRef<ActorApi | null>(null);

  // ---- the time, who is out and who has dropped in
  const [now, setNow] = useState(clock);
  useEffect(() => { const t = setInterval(() => setNow(clock()), 15_000); return () => clearInterval(t); }, []);
  const minute = minuteOf(now), trip = tripNow(g.favourite, minute, g.met, g.unwrapped), away = trip.state === "away" && g.finis.length > 1;
  const showing = wanted, home = showing === g.favourite ? trip.state : "home";

  const link = g.links[showing] ?? NO_LINK, reading = readings[readingKey(showing, link)] ?? null, name = nameOf(showing, g.names);
  const mood = reading?.mood ?? "happy", hour = hourAt(now, link, reading), phase = lightAt(now, link, g.links), night = isDark(phase), year = yearAt(now, link, g.links);
  const news = (hour >= 23 || hour < 6) && !reading?.warn && (mood !== "thrilled" || !!reading?.sky) ? "asleep" : reading?.pose ?? "", doing = reading?.warn ? news : home === "back" ? "parcel" : home === "packing" || home === "away" ? "packed" : news, unpacked = `${showing} ${Math.floor(minute / 1440)}`, pose: Pose | undefined = isPose(doing) && !gift && !(doing === "packed" && g.unpacked === unpacked) ? doing : undefined;
  // Asleep at night, but it wakes when you look in. The first look of the day finds it still in bed.
  const [visit, setVisit] = useState(0), today = Math.floor(minute / 1440), sleep: Sleep = doing === "asleep" ? "night" : home === "home" && !reading?.warn && hour >= 5 && hour < 11 && g.woke < today ? "morning" : "", sleeping = useRef(sleep);
  sleeping.current = sleep;
  desk.looking = showing;
  const guest = screen === "home" && home !== "away" && !sleep && !reading?.warn ? guestOf(showing, g.finis, now) : 0, bond: Bond = guest ? bondOf(showing, guest) : 0, guestName = guest ? nameOf(guest, g.names) : "";
  const care = homeOf(g.kept), stars = starsOf(g), treats = treatsFor(care, showing), full = !hungry(care, showing, now.getTime());
  const [opening, setOpening] = useState(false), giftReady = giftNow(care, now.getTime()).ready, packReady = stars >= PACK_STARS && g.finis.length < everyone(g.account).length && !opening;

  // The time there, when it is another time than here.
  const apart = ahead(now, link, reading), there = reading?.ahead !== undefined && Math.abs(apart) >= 15 ? clockTime(((minute + Math.round(apart)) % 1440 + 1440) % 1440) : "";
  const far = useComing((s) => s.on[showing]), farSay = !say && far && screen === "home" ? onTheWay(far) : "";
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
  useEffect(() => follow(phone), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onNative((what) => {
    const s = status();
    setPhone(s);
    setNow(clock());
    setAsleep(what === "pause");
    if (s.back) { setSheet("signin"); void cameBack(s.back); }
    if (what === "pause") return pauseSound();
    if (what === "time") return setFresh((n) => n + 1);
    if (what === "resume" || what === "open") {
      useGame.getState().reload();
      catchUp(doneOutside());
      void sync();
      follow(s);
      if (s.fini && useGame.getState().favourite) {
        setShowing(s.fini); setScreen("home"); setSheet(""); }
      if (s.panel) setPanel(s.panel as Panel);
      setFresh((n) => n + 1);
      setVisit((n) => n + 1);
    }
  }), []);
  useEffect(() => {
    window.__finiBack = () => {
      const card = document.querySelector<HTMLDialogElement>("dialog[open]");
      if (card) { card.close(); return true; }
      if (linking) { setLinking(null); return true; }
      if (sheet === "signin") { setSheet("settings"); return true; }
      if (gift) { setGift(null); return true; }
      if (sheet) { setSheet(""); return true; }
      if (panel && screen === "home") { setPanel(""); return true; }
      if (screen === "link" && g.links[showing]) { setScreen("home"); return true; }
      return false;
    };
  }, [linking, gift, sheet, panel, screen, showing, g.links]);
  useEffect(() => { if (g.adult) void countOpen(); }, [g.adult, visit]);
  useEffect(() => { if (g.account?.id) void countOnce("signed_in"); }, [g.account?.id]);
  useEffect(() => setQuiet(g.quiet), [g.quiet]);
  useEffect(() => { if (!g.quiet && !asleep && screen !== "age") return music(night); }, [night, g.quiet, screen, asleep]);
  useEffect(() => {
    const f = () => { if (document.hidden) pauseSound(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  useEffect(() => {
    catchUp(doneOutside());
    if (phone.back) { setSheet("signin"); void cameBack(phone.back); } else void sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { // signing in or out can change who lives here
    if (screen !== "home" && screen !== "pack" && screen !== "choose") return;
    if (!g.finis.length && screen !== "pack") { setPack(drawPack([], PACK)); setCard({ step: -1, up: false }); setSheet(""); setPanel(""); setScreen("pack"); }
    else if (g.finis.length && g.account && screen !== "home" && card.step < 0 && !opening) { setShowing(g.favourite); setScreen("home"); }
    else if (screen === "home" && !g.finis.includes(wanted)) setShowing(g.favourite);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.finis.join(), g.favourite, g.account?.id]);
  // Every day you look in, your favourite has found a treat.
  useEffect(() => {
    if (screen !== "home" || !showing || sleep) return;
    act({ do: "visit", fini: showing });
    if (showing !== g.favourite) return;
    const found = act({ do: "find" });
    if (found.ok) setTimeout(() => talk(`I found ${A[found.treats[0]]}! It's in the cupboard.`), 9000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, showing, sleep, fresh]);

  // ---- looking at the world
  const key = JSON.stringify(link);
  useEffect(() => {
    if (!showing || screen === "pack" || screen === "choose") return;
    let live = true;
    const look = () => call<Reading>("read", { fini: showing, ...(JSON.parse(key) as Link) }).then((r) => {
      if (!live) return;
      setReadings((all) => ({ ...all, [readingKey(showing, JSON.parse(key) as Link)]: r }));
      return r;
    }).catch(() => undefined);
    void look().then((r) => { if (live && r && screen === "home" && !sleeping.current) talk((!r.warn && !r.spell && Math.random() < 0.6 && opinion(showing, lifeFor(link.source, r.sky, phase))) || r.say); });
    const every = setInterval(() => void look(), 10 * 60_000);
    return () => { live = false; clearInterval(every); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, key, screen, fresh]);
  // Two Finis in one place will talk.
  const names = `${name}/${guestName}`, sky = reading?.sky ?? "", chatting = !!guest && !panel && !sheet && !gift;
  useEffect(() => {
    setAside("");
    if (!chatting) return;
    let n = slot(clock()), t: ReturnType<typeof setTimeout>;
    const [a, b] = names.split("/");
    const round = () => {
      const said = chatter(bond, n++, { a, b }, sky);
      const next = (i: number) => {
        clearTimeout(t);
        if (i >= said.length) { setAside(""); t = setTimeout(round, 24_000); return; }
        const [who, text] = said[i], hold = 1500 + text.length * 55;
        if (who === "a") { setAside(""); talk(text, 0); actor.current?.boing(0.16); actor.current?.face("happy", hold); }
        else { talk("", 0); setAside(text); guestActor.current?.boing(0.16); speak(text, guest, "happy"); guestActor.current?.face(bond === RIVALS ? "smug" : bond === SHY ? "smile" : "grin", hold); }
        t = setTimeout(() => { if (who === "a") talk("", 0); next(i + 1); }, hold);
      };
      next(0);
    };
    t = setTimeout(round, 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, chatting, names, bond, sky]);
  const remark = (what: keyof typeof ASIDES) => {
    if (!guest) return;
    const line = ASIDES[what][bond];
    setAside(line);
    speak(line, guest, "happy");
    setTimeout(() => setAside((now) => (now === line ? "" : now)), 2600);
  };

  function unwrap() {
    if (home !== "back") return;
    const find = chooseFind(g.finds, link.source, reading?.pose ?? "", trip.day);
    setPanel("");
    sound.burst();
    haptic("heavy");
    talk("", 0);
    actor.current?.face("wow", 2600);
    const { treats } = act({ do: "welcome", fini: showing, day: dayOf(trip.day * 864e5) });
    useGame.getState().set({ unwrapped: trip.day, ...(find ? { finds: [...g.finds, find], out: [find, ...g.out].slice(0, ROOM) } : {}) });
    setGift({ find, treats });
  }

  const sportOf = (fini: number) => readings[readingKey(fini, g.links[fini])]?.game?.sport ?? g.links[fini]?.config.sport;
  // Widget pictures: whoever you are with first, then your best pal.
  useEffect(() => {
    if (!g.favourite || screen === "pack") return;
    const t = setTimeout(() => void photograph([...new Set([showing || g.favourite, g.favourite, ...g.finis])].map((fini) => ({ fini, travels: fini === g.favourite, source: (g.links[fini] ?? NO_LINK).source, sport: sportOf(fini), now: withBall(readings[readingKey(fini, g.links[fini])]?.pose ?? "", sportOf(fini)) })), () => g.set({})), 1200); // saving again redraws the widget
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.favourite, g.finis.length, screen === "pack", key, sportOf(showing), showing, !far, reading?.pose, readings[readingKey(g.favourite, g.links[g.favourite])]?.pose]);
  const put = g.out.join();
  useEffect(() => { if (put) void photographFinds(put.split(",") as FindId[], () => g.set({})); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [put]);
  useEffect(() => { if (g.favourite && !g.met) g.set({ met: minuteOf(clock()) }); /* someone who chose before outings existed */ }, [g]);

  // ---- opening packs
  function nextCard() {
    if (card.step < 0) return;
    if (!card.up) { setCard({ ...card, up: true }); return; }
    sound.swish();
    haptic("click");
    if (card.step + 1 < pack.length) { setCard({ step: card.step + 1, up: false }); return; }
    const first = !g.finis.length;
    g.set({ finis: [...new Set([...g.finis, ...pack])] });
    setOpening(false);
    void sync();
    setCard({ step: -1, up: false });
    if (first) setScreen("choose");
    else { setPack([]); setScreen("home"); setSheet("finis"); }
  }
  function choose() {
    chooseFavourite(picked, { met: g.met || minuteOf(clock()) });
    setShowing(picked);
    haptic("heavy");
    sound.cheer();
    setScreen("link");
  }
  async function anotherPack() {
    if (!packReady) return;
    setOpening(true);
    let cards: number[] | null;
    if (g.account) cards = await packFromAccount();
    else {
      cards = drawPack(g.finis, NEXT_PACK);
      g.set({ finis: g.finis, stars: g.stars - PACK_STARS });
    }
    if (cards && !cards.length) { setOpening(false); setSheet(""); return talk("Somebody brand new came out! Update the app to meet them."); }
    if (!cards) { setOpening(false); setSheet(""); return talk("I can't reach the pack shop. Are we online?"); }
    setPack(cards);
    setSheet("");
    setCard({ step: -1, up: false });
    setScreen("pack");
  }

  function setLink(source: string, config: Config) {
    g.set({ links: { ...g.links, [showing]: { source, config } }, ...(link.source === "weather" && link.config.value ? { been: { ...g.been, [showing]: link.config } } : {}) });
    void countOnce("spark");
    if (source !== "weather") setReadings(({ [showing]: _, ...rest }) => rest);
    setLinking(null);
    haptic("click");
    setScreen(status().widgets === 0 && !g.links[showing] && (status().canPin || status().platform === "iphone") ? "pin" : "home");
  }

  const cardFini = card.step >= 0 ? byId.get(pack[card.step]) : undefined;
  const space = { "--top": `${phone.top}px`, "--bottom": `${phone.bottom}px`, "--keys": `${Math.max(0, phone.keyboard - phone.bottom)}px` } as CSSProperties;
  const at = screen === "pack" ? "pack" : screen === "choose" ? "choose" : "home";

  return (
    <div className="app" style={space} data-screen={screen} data-night={night}>
      <Canvas frameloop={asleep ? "never" : "always"} flat shadows="soft" resize={{ offsetSize: true }} dpr={Math.min(sharp, Math.max(1, devicePixelRatio))} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ position: [0, 1.5, 6.6], fov: 40 }} onCreated={({ gl }) => openStudio(gl)}>
        {screen !== "age" && screen !== "young" && (at === "pack" ? (
          <PackScene key={pack.join()} ids={pack} step={card.step} up={card.up} onOpen={() => setCard({ step: 0, up: false })} onTap={nextCard} pack={sealed} />
        ) : at === "choose" ? (
          <ChooseScene ids={g.finis} picked={picked} onPick={setPicked} />
        ) : (
          <HomeScene fini={showing} mood={mood} source={link.source} sky={reading?.sky ?? ""} spell={reading?.spell ?? ""} series={reading?.series ?? NONE} game={reading?.game} phase={phase} year={year} panel={screen === "home" ? panel : ""} pose={pose} guest={guest} guestMood={bond === RIVALS ? "calm" : "happy"} guestActor={guestActor} out={g.out} gift={gift?.find ?? null} ball={g.ball}
            sleep={sleep} visit={`${showing} ${visit}`} onSees={() => talk(sleep === "morning" ? "Morning! You came!" : "Oh. It's you. Hello.")} onUp={() => { if (sleep === "morning") g.set({ woke: today }); }}
            onPlay={() => { if (pose === "packed") g.set({ unpacked }); }} onPoke={() => remark("poked")} lift={screen === "link" ? 0.25 : screen === "pin" ? 0.14 : panel === "chat" && phone.keyboard > 0 ? 0.1 : 0} actor={actor}
            onStroke={() => { act({ do: "cuddle", fini: showing }); if (home === "back") unwrap(); }}
            treats={treats}
            onFeed={(what, visitor) => {
              const ate = feed(visitor ? guest : showing, what).ok;
              if (ate) setTimeout(() => remark(visitor ? "gotFed" : "fed"), 2500);
              if (visitor) { if (!ate) setAside("I couldn't eat another crumb."); return ate; }
              setTimeout(() => talk(ate ? FED[what] : "I'm full to the ears. Save it for later?"), ate ? 2300 : 0);
              return ate;
            }}
            onBall={(n) => {
              const best = n.over && n.score > g.best, prize = best ? BALLS.find((b) => b.at > g.best && b.at <= n.score) : undefined;
              setRally({ ...n, best, prize: prize?.name });
              if (!n.over) { if (n.hits > 0 && n.hits % 5 === 0 && n.word) remark("cheer"); return; }
              if (n.hits > 0) act({ do: "play", fini: showing });
              if (best) { g.set({ best: n.score, ...(prize ? { ball: won(n.score).at(-1)!.id } : {}) }); sound.cheer(); }
              remark("missed");
              talk(best && n.score > 5 ? "That's our best EVER!" : n.hits > 9 ? "I need a lie down." : n.hits > 2 ? "Again. Again!" : "Tap it when the ring gets small!");
            }} />
        ))}
        <Ease from={from} onChange={setSharp} />
        {at === "home" && <Follow actor={actor} guest={guestActor} />}
        <Ready />
      </Canvas>

      {(screen === "age" || screen === "young") && (
        <section className="cover">
          <h1 className="logo"><svg viewBox="-30 -30 1528 410" role="img" aria-label="Finiboo"><g fill="#fff" stroke="#fff" strokeWidth="46" strokeLinejoin="round">{LOGO.map(([, d]) => <path key={d} d={d} />)}</g>{LOGO.map(([colour, d]) => <path key={d} fill={colour} fillRule="evenodd" d={d} />)}</svg></h1>
          {screen === "age" ? (
            <>
              <p>Tell it what you love. It feels what happens.</p>
              <button className="go" onClick={() => { sound.tap(); g.set({ adult: true }); setScreen(g.finis.length ? "home" : "pack"); }}>I'm 14 or over</button>
              <button className="quiet" onClick={() => setScreen("young")}>I'm under 14</button>
              <p className="fine">We count how many people start and come back, never who. You can turn that off in the settings.</p>
            </>
          ) : (
            <>
              <p>This one is for people aged 14 and over. Come and find us when you're older. We'll keep a pack for you.</p>
              <button className="quiet" onClick={() => setScreen("age")}>Back</button>
            </>
          )}
        </section>
      )}

      {screen === "pack" && (
        <section className="foot">
          {card.step < 0 ? <><h1>Press the pack to open it</h1><button className="unseen" onClick={() => sealed.current?.rip()}>Rip the pack open</button></> : !card.up ? <h1 key={`t${card.step}`}>Tap to turn it over</h1> : cardFini && (
            <div key={card.step} className="reveal">
              <b className={`rare r-${rarity(cardFini).id}`}>{rarity(cardFini).label}</b>
              <button className="go" onClick={nextCard}>{card.step + 1 < pack.length ? "Next card" : g.finis.length ? "Take them home" : "Meet them all"}</button>
            </div>
          )}
          {canSignIn && !g.finis.length && card.step < 0 && <button className="quiet" onClick={() => setSheet("signin")}>I already have Finiboos on fini.boo</button>}
          {card.step >= 0 && <div className="dots" aria-label={`Card ${card.step + 1} of ${pack.length}`}>{pack.map((id, i) => <i key={id} className={i < card.step || (i === card.step && card.up) ? "on" : ""} />)}</div>}
        </section>
      )}

      {screen === "choose" && (
        <>
          <header className="head"><h1>{picked ? `${nameOf(picked)}?` : "Who's your favourite?"}</h1><p>{picked ? `${FAMILY[byId.get(picked)!.family].name} · ${byId.get(picked)!.clan}` : "They'll live on your home screen. You keep them all."}</p></header>
          <section className="foot"><button className="go" disabled={!picked} onClick={choose}>{picked ? `Pick ${nameOf(picked)}` : "Tap a Finiboo"}</button></section>
        </>
      )}

      {at === "home" && say && screen !== "link" && <p className={say.length > 100 ? "bubble long" : "bubble"} key={say} role="status">{say}</p>}
      {at === "home" && farSay && <p className="bubble" role="status">{farSay}</p>}
      {at === "home" && aside && guest > 0 && <p className="bubble theirs" key={aside} role="status">{aside}</p>}

      {screen === "link" && (
        <Sheet title={`What should ${name} care about?`} onClose={g.links[showing] ? () => setScreen("home") : undefined}>
          <div className="sources">
            {OFFERED.map((s) => (
              <button key={s.id} aria-pressed={link.source === s.id && !!g.links[showing]} onClick={() => { sound.tap(); const towns = s.id === "weather" && link.source !== s.id && g.been[showing]; if (towns) setLink(s.id, towns); else if (s.ask) setLinking(s); else setLink(s.id, {}); }}>
                <span aria-hidden="true">{s.icon}</span><b>{s.name}</b><small>{s.blurb}</small>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {linking && <Ask source={linking} old={link.source === linking.id ? link.config : {}} onBack={() => setLinking(null)} onDone={(c) => setLink(linking.id, linking.id === "weather" ? goTo(link, { value: c.value!, label: c.label! }) : c)} towns={linking.id === "weather" ? townsOf(link) : []} onDrop={(v) => g.set({ links: { ...g.links, [showing]: { source: "weather", config: drop(link, v) } } })} />}

      {screen === "pin" && (
        <section className="foot card">
          <h1>Put {name} on your home screen</h1>
          <p>{phone.platform === "iphone" ? BY_HAND : `That's where ${name} lives. The big size has room for the most.`}</p>
          {phone.platform === "iphone" ? <button className="go" onClick={() => setScreen("home")}>Got it</button> : <>
            <button className="go" onClick={() => { pinWidget(); setScreen("home"); }}>Add the widget</button>
            <button className="quiet" onClick={() => setScreen("home")}>Later</button>
          </>}
        </section>
      )}

      {screen === "home" && (
        <>
          <header className="bar">
            <button className="who" onClick={() => { sound.tap(); setSheet("finis"); }} aria-label="Your collection"><b>{name}</b><Hearts n={closeness(care, showing)} /></button>
            <button className="stars" onClick={() => { sound.tap(); setSheet("today"); }} aria-label={`${stars} stars. Today's gift and jobs`} data-new={giftReady || packReady}><Star />{stars}</button>
            <button className="round" aria-label="Settings" onClick={() => { sound.tap(); setSheet("settings"); }}><Icon d="M4 7h10M18 7h2M4 17h2M10 17h10M16 7a2 2 0 1 0 0-.01M8 17a2 2 0 1 0 0-.01" /></button>
          </header>
          {panel !== "chat" && panel !== "play" && !gift && (
            <div className="news"><button className="fact" data-warn={reading?.warn || undefined} onClick={() => { sound.tap(); setScreen("link"); }}>
              <span aria-hidden="true">{link.source === "football" ? FACTS[reading?.game?.sport ?? link.config.sport ?? "soccer"].emoji : sourceOf(link.source).icon}</span>
              <span><b>{reading ? reading.headline : "Having a look"}</b><small>{reading ? [[reading.subject, there].filter(Boolean).join(", "), reading.detail].filter(Boolean).join(" · ") : about(link.source, link.config)}</small></span>
              <em>Change</em>
            </button>
            {(link.source === "football" || link.source === "coin") && <a className="credit" href={sourceOf(link.source).by![1]}>{sourceOf(link.source).by![0]}</a>}
            {link.source === "weather" && <div className="towns" role="group" aria-label="Places">
              {townsOf(link).length > 1 && townsOf(link).map((t) => <button key={t.value} aria-pressed={t.value === link.config.value} onClick={() => { sound.tap(); haptic("tick"); g.set({ links: { ...g.links, [showing]: { source: "weather", config: goTo(link, t) } } }); }}>{t.label}</button>)}
              <button className="add" onClick={() => { sound.tap(); setLinking(sourceOf("weather")); }}>{townsOf(link).length > 1 ? "Edit" : "Add a place"}</button>
            </div>}</div>
          )}
          {panel === "play" && !rally?.over && (
            <div className="score"><b key={rally?.score ?? 0}>{rally?.score ?? 0}</b><small>{rally?.score ? `Best ${Math.max(g.best, rally.score)}` : "Tap as the ring closes. Flick for a trick."}</small>{rally?.word && <i key={`${rally.hits} ${rally.word}`}>{rally.word}</i>}</div>
          )}
          {panel === "play" && rally?.over && <Result rally={rally} best={g.best} ball={g.ball} onBall={(ball) => { sound.tap(); g.set({ ball }); }} />}
          {!panel && !gift && home === "back" && !reading?.warn ? (
            <section className="foot found-it"><button className="go" onClick={unwrap}>See what {name} found</button></section>
          ) : !panel && !gift && g.favourite > 0 && !reading?.warn && (
            <button className="trip" onClick={() => { sound.tap(); setSheet("finds"); }}><Icon d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 7.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6" />{
              away ? home === "away" ? `Out exploring together. Home about ${clockTime(trip.back)}` : `${nameOf(g.favourite, g.names)} is out exploring. Back about ${clockTime(trip.back)}` : home === "packing" ? `Setting off at ${clockTime(trip.leaves)}` : trip.leaves ? `Next adventure ${trip.leaves > minute + 60 * 9 || Math.floor(trip.leaves / 1440) > Math.floor(minute / 1440) ? "tomorrow" : "at"} ${clockTime(trip.leaves)}` : "Things we've found"}</button>
          )}
          {gift && (
            <section className="foot card gift-card">
              <h1>{gift.find ? FINDS[gift.find].name : "Absolutely nothing"}</h1>
              <p>“{gift.find ? FINDS[gift.find].story : "I've found everything there is to find. So I just went for a walk, and it was brilliant."}”</p>
              {gift.treats.length > 0 && <><TreatPictures treats={gift.treats} /><p>And {gift.treats.length === 1 ? "a treat" : "two treats"} for the cupboard.</p></>}
              <button className="go" onClick={() => { sound.cheer(); setGift(null); }}>{gift.find ? "Put it in our home" : "Lovely"}</button>
            </section>
          )}
          {panel === "feed" && <p className="tip">{!treats.length ? "No treats left. Your stars at the top show how to get more." : full ? `${name} is full. Try again tomorrow.` : <>Drag a treat to {name}<small>{treats.map((t) => `${PANTRY_SNACKS[t].name} ${care.treats[t]}`).join(", ")}</small></>}</p>}
          {panel === "chat" && <Chat key={showing} name={name} link={link} reading={reading} full={fullness(care, showing)} hearts={closeness(care, showing)} online={phone.chat} onSay={talk} actor={actor} />}
          {!(panel === "chat" && phone.keyboard > 0) && !gift && (
            <nav className="dock">
              {([["feed", "Feed", "M12 21C7 19 3.5 14.5 3.5 10.5 3.5 8 5 6.5 7.5 6.6 9.300 6.700 10.800 7.400 12 7.400S14.700 6.700 16.500 6.600C19 6.500 20.500 8 20.500 10.500 20.500 14.500 17 19 12 21ZM12 7C12 5 13 3.500 15 3"], ["play", "Play", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.500 9.500c5.500 2.600 11.500 2.600 17 0M3.500 14.500c5.500-2.600 11.500-2.600 17 0"], ["chat", "Chat", "M12 4C7 4 3.500 7 3.500 11c0 2.300 1.200 4.200 3 5.400L6 20l3.900-2.300c.7.100 1.400.200 2.100.200 5 0 8.500-3 8.500-7S17 4 12 4Z"]] as const).map(([id, label, d]) => (
                <button key={id} aria-label={label} title={label} aria-pressed={panel === id} onClick={() => { sound.tap(); haptic("tick"); setRally(null); setPanel(panel === id ? "" : id); }}><Icon d={d} /></button>
              ))}
            </nav>
          )}
        </>
      )}

      {sheet === "finis" && (
        <Collection stickers={phone.stickers} showing={showing} stars={stars} onClose={() => setSheet("")} onShow={(id) => { setShowing(id); setPanel(""); setSheet(""); sound.swish(); }} onOpen={packReady ? () => void anotherPack() : undefined} />
      )}
      {sheet === "finds" && <FindsSheet onClose={() => setSheet("")} />}
      {sheet === "today" && <Sheet title="Today" onClose={() => setSheet("")}><Today onOpen={packReady ? () => void anotherPack() : undefined} /></Sheet>}
      {sheet === "signin" && <Sheet title="Your account" onClose={() => setSheet("")}><SignIn /></Sheet>}
      {sheet === "settings" && (
        <Sheet title="Settings" onClose={() => setSheet("")}>
          {canSignIn && <button className="row" onClick={() => setSheet("signin")}><b>{g.account ? "Your account" : "Sign in"}</b><small>{g.account ? g.account.email : "Share your Finiboos, stars and treats with fini.boo"}</small></button>}
          {phone.canPin && <button className="row" onClick={pinWidget}><b>Add a widget</b><small>{phone.widgets ? `You have ${phone.widgets}` : "Put your Finiboo on the home screen"}</small></button>}
          {phone.platform === "iphone" && <p className="row"><b>Add a widget</b><small>{BY_HAND}</small></p>}
          <label className="row"><b>Sound</b><input type="checkbox" role="switch" checked={!g.quiet} onChange={(e) => g.set({ quiet: !e.target.checked })} /></label>
          <label className="row"><b>Moving widget</b><small>Turn off to save a little battery</small><input type="checkbox" role="switch" checked={!g.still} onChange={(e) => g.set({ still: !e.target.checked })} /></label>
          <label className="row"><b>Count me in the totals</b><small>How many people start and come back, never who</small><input type="checkbox" role="switch" checked={!g.uncounted} onChange={(e) => setCounted(e.target.checked)} /></label>
          {g.told.length > 0 && <button className="row" onClick={() => g.set({ told: [] })}><b>Forget what I've said</b><small>{g.told.length} {g.told.length === 1 ? "thing" : "things"} remembered, only on this phone</small></button>}
          <p className="fine">Weather: data from <a href="https://www.met.no/en">MET Norway</a>, and warnings in the US by the National Weather Service. This is not a warning service: it looks every half hour, so it can be late or miss one. Sport: data by <a href="https://sportscore.com/">SportScore</a>.{OFFERED.some((s) => s.id === "coin") && <> Coins: data provided by <a href="https://www.coinlore.com/">CoinLore</a>.</>} Towns from <a href="https://www.geonames.org/">GeoNames</a>. The weather and the towns are shared under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, and we round and sum them up.{!STORE && " Prices can be delayed and are not advice. Not connected with Steam or Chess.com."}</p>
          <p className="fine">If things ever feel too much, a person can help. In the UK and Ireland, call Samaritans free on 116 123, any time.</p>
          <a className="row" href="https://fini.boo/privacy" target="_top"><b>Privacy</b><small>What we keep, and how to ask for it or delete it</small></a>
        </Sheet>
      )}
      {!inApp && !desk.on && screen === "home" && !sheet && !gift && <button className="demo" onClick={() => { jump(30); setNow(clock()); setFresh((n) => n + 1); }}>Preview, {clockTime(minute)}. Tap to skip 30 minutes</button>}
    </div>
  );
}
function Ease({ from, onChange }: { from: number; onChange: (sharp: number) => void }) {
  const next = useMemo(() => ease(from), [from]);
  useFrame((_, dt) => { const sharp = next(dt * 1000); if (sharp) onChange(sharp); });
  return null;
}
const NONE: number[] = [];
const A: Record<Treat, string> = { berry: "a berry", acorn: "an acorn", chili: "a chili", chamomile: "some chamomile", lucky_charm: "a lucky charm", honey: "some honey", fizzy_pop: "a fizzy pop", picnic: "a picnic" };
const FED: Record<Treat, string> = {
  berry: "Berry! It's in my ears!", acorn: "Crunchy. I kept the hat.", chili: "Hot! Hot! Can I have another?", chamomile: "Mmm. I might sit down for a bit.",
  lucky_charm: "I feel lucky. Ask me anything.", honey: "My paws are stuck together. Worth it.", fizzy_pop: "I can hear bubbles in my tummy!", picnic: "A picnic! Everybody dig in!",
};

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

const Hearts = ({ n }: { n: number }) => (
  <span className="hearts" key={n} aria-label={`Closeness ${n}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.500 2.500 12 2.500 8.400A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.400C21.500 12 19 15.500 12 21Z" fill="currentColor" /></svg>{n}</span>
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
function Follow({ actor, guest }: { actor: React.MutableRefObject<ActorApi | null>; guest: React.MutableRefObject<ActorApi | null> }) {
  const { camera, gl } = useThree(), v = useMemo(() => new Vector3(), []);
  useFrame(() => {
    for (const [who, y, x] of [[actor, "--head", "--headx"], [guest, "--guest", "--guestx"]] as const) {
      if (!who.current) continue;
      who.current.top(v).project(camera);
      document.documentElement.style.setProperty(y, `${Math.round((1 - v.y) * 0.5 * gl.domElement.clientHeight)}px`);
      document.documentElement.style.setProperty(x, `${Math.round((1 + v.x) * 0.5 * gl.domElement.clientWidth)}px`);
    }
  });
  return null;
}
/** Lets tests know something has been drawn. */
function Ready() {
  const n = useRef(0);
  useFrame(() => { if (++n.current === 5) document.documentElement.dataset.ready = "1"; });
  return null;
}

/** Your binder, the same one as on the website: a pocket for every Finiboo there is. Take a card out to read it and to do things with whoever is on it. */
function Collection({ stickers, showing, stars, onClose, onShow, onOpen }: { /** There is a WhatsApp on this phone. */ stickers?: boolean; showing: number; stars: number; onClose: () => void; onShow: (id: number) => void; onOpen?: () => void }) {
  const g = useGame(), [by, setBy] = useState<Sort>("family"), [only, setOnly] = useState(false), [chosen, setChosen] = useState(0);
  const all = everyone(g.account);
  const { pockets, groups } = useMemo(() => {
    const own = new Set(g.finis);
    return arrange(all.filter((f) => !only || own.has(f.tokenId)).map((fini): Slot => ({ fini, have: own.has(fini.tokenId), mark: fini.tokenId === g.favourite ? "Favourite" : undefined })), by);
  }, [g.finis, g.favourite, by, only, all]);
  const yours = pockets.filter((s): s is Slot => !!s?.have), at = yours.findIndex((s) => s.fini.tokenId === chosen);
  return (
    <Sheet title={`Your binder, ${g.finis.length.toLocaleString("en-GB")} of ${all.length.toLocaleString("en-GB")}`} className="tall is-binder" onClose={onClose}>
      <div className="sort">
        <div role="group" aria-label="Group by">
          {(["family", "clan"] as const).map((k) => <button key={k} aria-pressed={by === k} onClick={() => { sound.tap(); setBy(k); }}>{k === "family" ? "Family" : "Clan"}</button>)}
        </div>
        <button aria-pressed={only} onClick={() => { sound.tap(); setOnly(!only); }}>Only mine</button>
      </div>
      <Binder key={`${by}${only}`} slots={pockets} groups={groups} narrow onOpen={(id) => { sound.swish(); haptic("click"); setChosen(id); }} />
      {onOpen ? <button className="go" onClick={onOpen}>Open a new pack, {PACK_STARS} stars</button> : g.finis.length < all.length && (
        <div className="next"><progress max={PACK_STARS} value={stars} /><small>{PACK_STARS - stars} stars to your next pack</small></div>
      )}
      {g.newer > 0 && <p>{g.newer === 1 ? "One more of yours is" : `${g.newer} more of yours are`} too new for this version of the app. Update it to meet {g.newer === 1 ? "them" : "them all"}.</p>}
      {stickers && <button className="quiet" onClick={() => { sound.tap(); addStickers(); }}>Add Finiboo stickers to WhatsApp</button>}
      {at >= 0 && (
        <CardOpen slot={yours[at]} onClose={() => setChosen(0)} onStep={yours.length > 1 ? (n) => { sound.swish(); setChosen(yours[(at + n + yours.length) % yours.length].fini.tokenId); } : undefined}>
          <CardMenu key={chosen} id={chosen} here={chosen === showing} onShow={() => onShow(chosen)} />
        </CardOpen>
      )}
    </Sheet>
  );
}
function CardMenu({ id, here, onShow }: { id: number; here: boolean; onShow: () => void }) {
  const g = useGame(), f = byId.get(id)!, link = g.links[id] ?? NO_LINK, [name, setName] = useState(nameOf(id, g.names)), best = g.favourite === id;
  const rename = () => { const n = name.trim().slice(0, 16), was = nameOf(id, g.names); if (n !== was) callIt(id, n === f.name ? "" : n); if (!n) setName(f.name); };
  return (
    <div className="card-menu">
      <label>Name<input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
      <p>{about(link.source, link.config)}{best ? "." : `. ${BOND[bondOf(id, g.favourite)]} with ${nameOf(g.favourite, g.names)}.`}</p>
      <div className="pair">
        <button className="go small" onClick={onShow}>{here ? "Go back to them" : "Visit"}</button>
        <button className="go small pale" disabled={best} onClick={() => { sound.cheer(); haptic("click"); chooseFavourite(id); }}>{best ? "Your favourite" : "Make favourite"}</button>
      </div>
    </div>
  );
}
/** How it went, what you've won, and what's next. */
function Result({ rally, best, ball, onBall }: { rally: BallNews & { best: boolean; prize?: string }; best: number; ball: BallId; onBall: (b: BallId) => void }) {
  const have = won(best), next = nextBall(best), from = have[have.length - 1].at;
  return (
    <section className="result" aria-live="polite">
      <div><b>{rally.score}</b><small>{rally.best ? "New best!" : `Best ${best}`}</small></div>
      {rally.prize && <h1>You won the {rally.prize.toLowerCase()}!</h1>}
      {next && <div className="next"><progress max={next.at - from} value={best - from} /><small>{next.name} at {next.at}</small></div>}
      {have.length > 1 && <div className="balls" role="group" aria-label="Your balls">{have.map((b) => <button key={b.id} aria-pressed={ball === b.id} onClick={() => onBall(b.id)}>{b.name}</button>)}</div>}
      <small>Tap the ball to go again</small>
    </section>
  );
}

/** Everything brought home so far. Tap one to hear its story, or to put it out or away. */
function FindsSheet({ onClose }: { onClose: () => void }) {
  const g = useGame(), [chosen, setChosen] = useState<FindId | null>(g.finds.at(-1) ?? null), out = !!chosen && g.out.includes(chosen);
  return (
    <Sheet title="Things we've found" className="tall" onClose={onClose}>
      {chosen ? (
        <div className="chosen" style={{ "--c": "#8fd0f4" } as CSSProperties}>
          <FindPicture id={chosen} />
          <div><h1>{FINDS[chosen].name}</h1><small>“{FINDS[chosen].story}”</small>
            <div className="pair"><button className="go small pale" onClick={() => { sound.tap(); g.set({ out: out ? g.out.filter((x) => x !== chosen) : [chosen, ...g.out].slice(0, ROOM) }); }}>{out ? "Put away" : "Put out"}</button></div></div>
        </div>
      ) : <p>Your favourite goes exploring once a day, and comes home with something. What it finds depends on what it's linked to.</p>}
      <div className="cells finds">
        {FIND_IDS.map((id) => {
          const mine = g.finds.includes(id);
          return <button key={id} disabled={!mine} aria-pressed={chosen === id} onClick={() => { sound.tap(); setChosen(id); }}>{mine ? <FindPicture id={id} /> : <span className="missing" aria-hidden="true">?</span>}<b>{mine ? FINDS[id].name : "Not found yet"}</b></button>;
        })}
      </div>
    </Sheet>
  );
}
const pictures = new Map<FindId, Promise<string>>();
function FindPicture({ id }: { id: FindId }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    if (!pictures.has(id)) pictures.set(id, findPhoto(id, 220).then((c) => c.toDataURL("image/webp", 0.88)));
    void pictures.get(id)!.then((s) => { if (live) setSrc(s); });
    return () => { live = false; };
  }, [id]);
  return src ? <img src={src} alt="" /> : <span className="missing" aria-hidden="true" />;
}

function Ask({ source, old, towns, onBack, onDone, onDrop }: { source: Source; old: Config; /** Weather: where it goes already. */ towns: Place[]; onBack: () => void; onDone: (c: Config) => void; onDrop: (town: string) => void }) {
  const [text, setText] = useState(source.kind === "holdings" || source.id === "weather" ? "" : source.kind === "text" ? old.value ?? "" : old.label ?? ""), [day, setDay] = useState(source.kind === "date" ? old.value ?? "" : "");
  const [found, setFound] = useState<Suggestion[] | null>(null), [bad, setBad] = useState(""), [own, setOwn] = useState<Holding[]>(old.holdings ?? []);
  const searching = source.kind === "search" || source.kind === "holdings";
  useEffect(() => {
    setBad("");
    if (!searching || text.trim().length < 2) { setFound(null); return; }
    let live = true;
    const known = source.id === "football" ? ours(text) : null;
    if (known?.length) setFound(known);
    const t = setTimeout(() => call<Suggestion[]>("search", { source: source.id, q: text }).then((r) => { if (live) setFound(known ? withOthers(known, r) : r); }, () => { if (live) { if (!known?.length) setFound(null); setBad("Couldn't look that up. Are you online?"); } }), 350);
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
        {!source.picks && !(source.kind === "holdings" && own.length >= 12) && <input className="big" autoFocus value={text} placeholder={source.hint} aria-label={source.ask} autoComplete="off" autoCapitalize={source.kind === "text" ? "none" : "words"} spellCheck={false} maxLength={80} onChange={(e) => setText(e.target.value)} />}
        {source.kind === "date" && <label className="when">When is it?<input className="big" type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>}
        {bad && <p className="fine" role="alert">{bad}</p>}
        {found && (found.length ? (
          <ul className="found">{found.map((f) => (
            <li key={f.value}><button type="button" onClick={() => {
              sound.tap();
              if (source.kind === "search") return onDone({ value: f.value, label: f.label, ...(f.colours ? { colours: f.colours } : {}), ...(f.sport ? { sport: f.sport } : {}) });
              if (!own.some((h) => h.value === f.value)) setOwn([...own, { value: f.value, label: f.label, shares: 1 }]);
              setText("");
            }}><b>{f.label}</b><small>{f.detail}</small></button></li>
          ))}</ul>
        ) : <p className="fine">Nothing by that name. Try another spelling.</p>)}
        {source.id === "weather" && !found && !bad && <>
          {towns.map((t) => <div className="own" key={t.value}><b>{t.label}</b>{towns.length > 1 ? <button type="button" className="round" aria-label={`Remove ${t.label}`} onClick={() => { sound.tap(); onDrop(t.value); }}><Icon d="M6 6l12 12M18 6L6 18" /></button> : <small>Add another before you take this one off</small>}</div>)}
          <ul className="found">{SOMEWHERE.filter((s) => !towns.some((t) => t.label === s.label)).map((t) => <li key={t.value}><button type="button" onClick={() => { sound.tap(); onDone(t); }}><b>{t.label}</b></button></li>)}</ul>
        </>}
        {source.picks && <ul className="found">{source.picks.map((p) => <li key={p.value}><button type="button" onClick={() => { sound.tap(); onDone(p); }}><b>{p.label}</b></button></li>)}</ul>}
        {source.kind !== "search" && !source.picks && <button className="go" disabled={!ready}>That's it</button>}
        {(source.note || source.by) && <p className="fine">{source.by && <a href={source.by[1]}>{source.by[0]}</a>}{source.by && source.note && ". "}{source.note}</p>}
      </form>
    </Sheet>
  );
}

/** What was said, for whoever answers next. Only the Finiboo's last reply is shown, over its head. */
type Line = { me: boolean; text: string };
function Chat({ name, link, reading, full, hearts, online, onSay, actor }: { name: string; link: Link; reading: Reading | null; full: number; hearts: number; online: boolean; onSay: (s: string, hold?: number) => void; actor: React.MutableRefObject<ActorApi | null> }) {
  const g = useGame(), said = useRef<Line[]>([]), before = useRef<Before>(), [text, setText] = useState(""), [thinking, setThinking] = useState(false), [help, setHelp] = useState(false), [check, setCheck] = useState<Said["link"]>(), [fresh, setFresh] = useState(true);
  const [lat, lng] = link.source === "weather" ? (link.config.value ?? "").split(",") : [], town: Town | null = lat && lng ? { at: `${lat},${lng}`, name: link.config.label || "your town" } : null;
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    onSay(town ? `Ask me about the weather in ${town.name}. Or anywhere.` : "What shall we talk about?", 0);
    return () => { here.current = false; onSay(""); };
    /* once, on opening */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** The real forecast first, then the AI if there is one, then the lines kept on the phone. */
  async function think(asked: string): Promise<{ text: string; link?: Said["link"]; gentle?: boolean }> {
    if (town) {
      const sky = await weatherAnswer(asked, { town, now: clock().getTime(), look: twice((url) => call("look", { url })), before: before.current, change: asPretended });
      if (sky) { before.current = sky.before; return sky; }
    } else if (aboutSky(asked)) {
      const who = g.finis.find((f) => g.links[f]?.source === "weather" && g.links[f].config.label);
      return { text: notMySky(who ? { name: nameOf(who, g.names), place: g.links[who].config.label! } : undefined) };
    }
    const own = reply(asked, { name, reading, told: g.told, full, hour: clock().getHours(), date: clock().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), hearts, last: said.current.filter((l) => !l.me).pop()?.text });
    if (own.remember && !g.told.includes(own.remember)) g.set({ told: [...g.told, own.remember].slice(-20) });
    if (online) {
      try {
        return { gentle: own.gentle, text: await call<string>("chat", { name, mood: reading?.mood ?? "happy", subject: reading?.subject ?? "", headline: reading?.headline ?? "", told: g.told.slice(-8), history: said.current.slice(-8) }) };
      } catch { /* the phone's own answer will do */ }
    } else await new Promise((r) => setTimeout(r, 500 + own.text.length * 9));
    return own;
  }
  async function send(e?: FormEvent, quick?: string) {
    e?.preventDefault();
    const asked = (quick ?? text).trim().slice(0, 200);
    if (!asked || thinking) return;
    setText("");
    setFresh(false);
    setCheck(undefined);
    haptic("tick");
    if (inCrisis(asked)) { // never a joke, never a babble, never sent anywhere
      actor.current?.face("calm", 6000);
      onSay("");
      setHelp(true);
      return;
    }
    setHelp(false);
    onSay("");
    said.current.push({ me: true, text: asked });
    setThinking(true);
    const answer = await think(asked);
    if (!here.current) return;
    said.current.push({ me: false, text: answer.text });
    setThinking(false);
    setCheck(answer.link);
    if (!answer.gentle) actor.current?.boing(0.22);
    actor.current?.face(answer.link || answer.gentle ? "calm" : "happy", answer.gentle ? 5000 : 1500);
    onSay(answer.text, 0);
  }
  return (
    <section className="chat">
      {help && <div className="help" role="alert"><p>{CARE_LINE}</p><a href="tel:116123">Call Samaritans, 116 123</a><small>Free, day and night, in the UK and Ireland. If you're in danger now, call 999.</small><a href="https://findahelpline.com">Help in other countries</a></div>}
      {thinking && <p className="dotty" role="status" aria-label={`${name} is thinking`}><i /><i /><i /></p>}
      {check && <a className="check" href={check.url} target="_blank" rel="noreferrer">{check.label}</a>}
      {fresh && <div className="quick">{(town ? ["Will it rain today?", "What should I wear?", "How's the weekend?"] : ["How are you?", "What's happening?", "Tell me a joke"]).map((q) => <button key={q} onClick={() => void send(undefined, q)}>{q}</button>)}</div>}
      <form onSubmit={(e) => void send(e)}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Say something to ${name}`} aria-label={`Say something to ${name}`} maxLength={200} enterKeyHint="send" autoComplete="off" />
        <button className="round" aria-label="Send" disabled={!text.trim()}><Icon d="M12 19V5M6 11l6-6 6 6" /></button>
      </form>
    </section>
  );
}
