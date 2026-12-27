import { driftTier, driftColors } from "../game/rally/handling";
import { cupSlot, trackBook, ghostAt, cups, paints, settle, placePrize, puffedOut, BONUS, RACE_ENERGY, type Payline, type Trace } from "../game/rally/career";
import { charms, trails, readCloset, saveCloset, hasItem, itemId, type Charm, type TrailStyle } from "../game/rally/closet";
import { useEnergy } from "../state/energyStore";
import { formatWait, msToNext, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { StarsChip } from "../components/StarsChip";
import { createScore } from "../game/rally/score";
import { altitude } from "../components/rally/Kart";
import { readRecord, recordKey } from "../game/rally/records";
import { submitRally } from "../lib/rallyBoard";
import { ItemIcon } from "../components/rally/ItemIcon";
import { items, itemLook, nextItem, type Item } from "../game/rally/items";
import { useMemo, useEffect, useRef, useState, type PointerEvent } from "react";
import { Portrait, PortraitCanvas } from "../components/three/RunPortraits";
import { Link, useSearchParams } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { PACK_COST_STARS, useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { roster } from "../game/run/roster";
import { launch, clock, laps, newRace, step } from "../game/rally/race";
import { length, courses, type Track } from "../game/rally/course";
import { Circuit } from "../components/rally/Circuit";
import "./rally.css";

type Mode = "menu" | "count" | "driving" | "paused" | "results";
const carousel = Object.keys(items) as Item[];
const ordinal = ["", "1st", "2nd", "3rd", "4th", "5th"];
const medal = ["", "Gold", "Silver", "Bronze"];
const mapPath = (track: Track) =>
  Array.from({ length: 150 }, (_, i) => courses[track].road((i / 150) * length))
    .map((p) => -p.x + "," + -p.z)
    .join(" ");
/** Coral Cove opens once any Fini has finished a race on Acornwood. */
const COVE_KEY = "fini.rally.coveOpen";
const coveOpenSaved = () => { try { return localStorage.getItem(COVE_KEY) === "1"; } catch { return false; } };
/** Starlight Loop opens once any Fini has finished a race on Coral Cove. */
const STAR_KEY = "fini.rally.starOpen";
const starOpenSaved = () => { try { return localStorage.getItem(STAR_KEY) === "1"; } catch { return false; } };
const MAP_INK: Record<Track, [string, string]> = { wood: ["#5b3a1e", "#ffe7a8"], cove: ["#1f6f8b", "#bdf1ff"], star: ["#2b2160", "#ff9fe0"] };
const MAP_NOTE: Record<Track, string> = { wood: "Orchard hill & waterfall", cove: "Beach, waves & tide boosts", star: "A glowing road through space" };
const mapBox = (track: Track) => {
  const pts = Array.from({ length: 150 }, (_, i) => courses[track].road((i / 150) * length));
  const xs = pts.map((p) => -p.x), zs = pts.map((p) => -p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const pad = 14;
  return `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}`;
};

export function RallyPage() {
  const account = useAccount((s) => s.id),
    starters = useAccount((s) => s.starters);
  const { load, bestBud, accountId } = useBestBud();
  useEffect(() => {
    if (accountId !== account) load(account);
  }, [load, account, accountId]);
  const team = (starters ?? []).flatMap((id) => roster.filter((f) => f.tokenId === id));
  const favorite = account === accountId ? bestBud : null;
  return (
    <Rally
      key={JSON.stringify([account, starters, favorite])}
      team={team}
      favorite={favorite}
      owner={team.length ? (account ?? "guest") : "loaner"}
    />
  );
}

function Rally({ team, favorite, owner }: { team: typeof roster; favorite: number | null; owner: string }) {
  const [driver, choose] = useState(
    () => { const awake = team.filter((f) => useEnergy.getState().energyOf(f.tokenId)); return awake.find((f) => f.tokenId === favorite) ?? awake[0] ?? team[0] ?? roster.find((f) => f.tokenId === 1214)!; },
  );
  const ids = [
    driver.tokenId,
    ...[1083, 121, 1077, 1045, 1029].filter((i) => i !== driver.tokenId).slice(0, 4),
  ];
  const name = displayFiniName(driver);
  const key = recordKey(owner, driver.tokenId);
  const [book, setBook] = useState(() => readRecord(key));
  const [record, newBest] = useState(false),
    [failed, saveFailed] = useState(false);
  const [search, changeSearch] = useSearchParams();
  // Open if this browser saw an Acornwood finish, or any of your Finis already has one saved.
  const [coveOpen, setCoveOpen] = useState(
    () => coveOpenSaved() || team.some((f) => (trackBook(readRecord(recordKey(owner, f.tokenId)), "wood")?.races ?? 0) > 0),
  );
  const [starOpen, setStarOpen] = useState(
    () => (import.meta.env.DEV && new URLSearchParams(location.search).has("unlock")) || starOpenSaved() || team.some((f) => (trackBook(readRecord(recordKey(owner, f.tokenId)), "cove")?.races ?? 0) > 0),
  );
  const [justOpened, setJustOpened] = useState<Track | null>(null);
  const asked = search.get("track");
  const track: Track = asked === "star" && starOpen ? "star" : asked === "cove" && coveOpen ? "cove" : "wood";
  const [race] = useState(() => newRace(1, 0, track));
  const path = useMemo(() => mapPath(track), [track]);
  function selectTrack(value: Track) {
    Object.assign(race, newRace(1, cup, value));
    changeSearch({ track: value }, { replace: true });
  }
  const [cup, setCup] = useState(0),
    [paint, setPaint] = useState(book?.paint ?? 0),
    [ghost, setGhost] = useState(true);
  const [reward, setReward] = useState(0);
  const [paylines, setPaylines] = useState<Payline[]>([]);
  const [prizeSnack, setPrizeSnack] = useState<SnackKind | null>(null);
  const [puffed, setPuffed] = useState(false);
  // Your own drivers pay ⚡ to race for Stars. A borrowed one, before you have a team, practises for records only.
  const paid = useRef(false);
  // Kept for the rewards logic; the results screen now shows only places.
  void [paylines, prizeSnack, puffed, PANTRY_SNACKS];
  const [closet, setCloset] = useState(() => readCloset(owner));
  const books = team.flatMap((f) => readRecord(recordKey(owner, f.tokenId)) ?? []);
  const charm: Charm = hasItem(closet, books, "charm", closet.charm) ? closet.charm : "none";
  const trailStyle: TrailStyle = hasItem(closet, books, "trail", closet.trail) ? closet.trail : "classic";
  const ownsDriver = useAccount((s) => s.id === owner && !!s.starters?.includes(driver.tokenId));
  const energy = useEnergy(), tired = ownsDriver && !energy.energyOf(driver.tokenId);
  const asleep = `${name} is too tired to race. Up in ${formatWait(msToNext(energy.energy[driver.tokenId], Date.now()))}, or sooner with a treat.`;
  function wear(kind: "charm" | "trail", id: string) {
    const goal = kind === "charm" ? charms[id as Charm] : trails[id as TrailStyle];
    let next = closet;
    if (!hasItem(closet, books, kind, id)) {
      if (!goal.stars || !useAccount.getState().spendStars(goal.stars)) return;
      next = { ...next, owned: [...next.owned, itemId(kind, id)] };
    }
    next = kind === "charm" ? { ...next, charm: id as Charm } : { ...next, trail: id as TrailStyle };
    setCloset(next);
    saveCloset(owner, next);
  }
  const [unlockText, setUnlockText] = useState("");
  const balance = useAccount((s) => s.stars);
  const garage = useRef<HTMLDialogElement>(null);
  const trace = useRef<Trace>([]),
    replay = useRef<Trace>([]);
  const score = useRef<ReturnType<typeof createScore> | null>(null);
  const runs = book?.races ?? 0,
    prior = book?.cups?.[cupSlot(track, cup)];
  const paintIndex = paints[paint]?.unlock <= runs ? paint : 0;
  const ghostPosition = ghostAt(replay.current, race.elapsed);
  const gap = ghostPosition ? Math.round(ghostPosition.distance - race.cars[0].distance) : 0;
  const activeCup = cups[cup];
  function pickDriver(f: typeof driver) {
    const next = readRecord(recordKey(owner, f.tokenId));
    choose(f);
    setBook(next);
    setPaint(next?.paint ?? 0);
    if ((next?.races ?? 0) < activeCup.unlock) setCup(0);
  }
  const [mode, setMode] = useState<Mode>("menu");
  const guide = useRef<HTMLDialogElement>(null);
  const ignition = useRef(0),
    gasY = useRef(0);
  const [count, showCount] = useState(3);
  const [, update] = useState(0);
  const mirror = useRef<HTMLDivElement>(null);
  const timer = useRef(0),
    hud = useRef(0),
    pending = useRef(0);
  const keys = useRef(new Set<string>()),
    drop = useRef(false);
  const [sound, enable] = useState(true);
  const audio = useRef<AudioContext | null>(null);
  function unlock() {
    if (!window.AudioContext) return;
    audio.current ??= new AudioContext();
    score.current ??= createScore(audio.current);
    void audio.current.resume();
  }
  function ping(freq: number, time = 0.14, delay = 0) {
    const c = audio.current;
    if (!sound || !c) return;
    const osc = c.createOscillator(),
      vol = c.createGain(),
      at = c.currentTime + delay;
    osc.type = "triangle";
    osc.frequency.value = freq;
    vol.gain.setValueAtTime(0.108, at);
    vol.gain.exponentialRampToValueAtTime(0.001, at + time);
    osc.connect(vol).connect(c.destination);
    osc.start(at);
    osc.stop(at + time);
  }
  function clear() {
    keys.current.clear();
    drop.current = false;
    ignition.current = 0;
  }
  function start() {
    if (sound) unlock();
    // Same ⚡ pool as cups: every race costs energy, and nobody races without any.
    paid.current = ownsDriver && !useEnergy.getState().enterCup([driver.tokenId]).length;
    if (ownsDriver && !paid.current) return;
    replay.current = ghost ? (prior?.trace ?? []) : [];
    trace.current = [[0, 0, 0, 0]];
    Object.assign(
      race,
      newRace(ghost && prior?.trace.length ? prior.seed : Math.floor(Math.random() * 4294967296), cup, track),
    );
    // Local testing only: ?at=440 starts every kart that many metres into the lap.
    const jump = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get("at")) : 0;
    if (jump) for (const k of race.cars) k.distance += jump;
    clear();
    timer.current = 3;
    pending.current = 0;
    showCount(3);
    ping(430);
    setMode("count");
  }
  function pause() {
    clear();
    setMode("paused");
  }
  function resume() {
    clear();
    setMode(timer.current > 0 ? "count" : "driving");
  }
  useEffect(
    () => () => {
      score.current?.stop();
      score.current = null;
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (guide.current?.open || garage.current?.open) return;
      if (e.repeat) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (mode === "paused") resume();
        else if (mode === "count" || mode === "driving") pause();
      }
      if (mode !== "driving" && mode !== "count") return;
      if (
        [
          "ArrowUp",
          "KeyW",
          "ArrowLeft",
          "ArrowRight",
          "Space",
          "ShiftLeft",
          "ShiftRight",
          "KeyA",
          "KeyD",
          "KeyE",
          "KeyX",
        ].includes(e.code)
      ) {
        e.preventDefault();
        keys.current.add(e.code);
        if (e.code === "KeyE" || e.code === "KeyX") drop.current = true;
      }
    }
    function up(e: KeyboardEvent) {
      keys.current.delete(e.code);
    }
    function blur() {
      if (mode === "driving" || mode === "count") pause();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [mode]);
  function bind(key: string) {
    const release = () => {
      keys.current.delete(key);
      if (key === "gas") keys.current.delete("slide");
    };
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        if (key === "gas") gasY.current = e.clientY;
        keys.current.add(key);
        if (key === "drop") drop.current = true;
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        if (key !== "gas" || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        if (gasY.current - e.clientY > 30) keys.current.add("slide");
        else keys.current.delete("slide");
      },
      onPointerUp: release,
      onLostPointerCapture: release,
      onPointerCancel: release,
    };
  }
  function advance(dt: number) {
    score.current?.update(race, driver.tokenId, sound && (mode === "count" || mode === "driving"));
    const gas = keys.current.has("ArrowUp") || keys.current.has("KeyW") || keys.current.has("gas");
    if (mode === "count") {
      if (gas && !ignition.current) {
        ping(170, 0.19);
        ping(240, 0.18, 0.07);
        ping(340, 0.2, 0.13);
      }
      ignition.current = gas ? ignition.current || timer.current : 0;
      race.throttle = gas;
      update((t) => t + 1);
      timer.current = Math.max(0, timer.current - Math.min(dt, 0.16));
      const now = Math.ceil(timer.current);
      if (now !== count) {
        showCount(now);
        ping(now ? 430 : 880, 0.35);
      }
      if (!now) {
        launch(race, ignition.current);
        if (race.stall) {
          ping(136, 0.24);
          ping(86, 0.35, 0.12);
        }
        if (race.boost) {
          ping(1175, 0.31, 0.08);
          ping(1568, 0.37, 0.17);
        }
        setMode("driving");
      }
      return;
    }
    if (mode !== "driving" || race.finished) return;
    const pressed = (...codes: string[]) => codes.some((code) => keys.current.has(code));
    const steer = Number(pressed("ArrowRight", "KeyD", "right")) - Number(pressed("ArrowLeft", "KeyA", "left"));
    const drift = pressed("Space", "ShiftLeft", "ShiftRight", "drift", "slide");
    const incoming = race.shots.some((s) => s.target === 0);
    const event = race.event;
    pending.current += Math.min(0.2, dt);
    while (pending.current >= 1 / 90 && !race.finished) {
      step(race, { gas, drift, steer, drop: drop.current }, 1 / 90);
      const sample = trace.current;
      if (race.finished || race.cars[0].distance - sample[sample.length - 1][1] >= 2.5) {
        const kart = race.cars[0];
        sample.push([
          race.elapsed,
          ...[kart.distance, kart.lane, altitude(kart)].map((n) => Math.round(n * 1000) / 1000),
        ]);
      }
      pending.current -= 1 / 90;
      drop.current = false;
    }
    if (!incoming && race.shots.some((s) => s.target === 0)) {
      ping(360, 0.12);
      ping(360, 0.12, 0.14);
    }
    if (event !== race.event) {
      ping(640);
      ping(960, 0.18, 0.075);
    }
    hud.current += dt;
    if (hud.current > 0.05) {
      update((t) => t + 1);
      hud.current = 0;
    }
    if (race.finished) {
      clear();
      const ghostTime = replay.current.length ? replay.current[replay.current.length - 1][0] : 0;
      const { book: result, amount, pay, best } = settle(book, race, trace.current, paintIndex, ghostTime);
      const account = useAccount.getState();
      const earned = paid.current && account.id === owner && account.starters?.includes(driver.tokenId) ? amount : 0;
      if (earned) {
        account.addStars(earned);
        if (pay.snack) useEnergy.getState().addSnacks([pay.snack]);
        if (pay.tired) useEnergy.getState().loseCup([driver.tokenId]);
      }
      setReward(earned);
      setPaylines(paid.current ? pay.lines : []);
      setPrizeSnack(earned ? pay.snack : null);
      setPuffed(!!earned && pay.tired);
      const after = [
        ...team.filter((f) => f.tokenId !== driver.tokenId).flatMap((f) => readRecord(recordKey(owner, f.tokenId)) ?? []),
        result,
      ];
      const newlyEarned = [
        ...Object.values(charms).filter((c) => c.check && !c.check(books) && c.check(after)).map((c) => c.icon + " " + c.name + " charm"),
        ...Object.values(trails).filter((c) => c.check && !c.check(books) && c.check(after)).map((c) => c.name + " trail"),
      ];
      setUnlockText(
        [
          ...newlyEarned.map((n) => n + " earned"),
          ...cups.filter((c) => c.unlock === result.races).map((c) => c.name + " Cup unlocked"),
          ...paints.filter((c) => c.unlock === result.races).map((c) => c.name + " paint unlocked"),
        ]
          .filter(Boolean)
          .join(" · "),
      );
      newBest(best);
      setBook(result);
      try {
        localStorage.setItem(key, JSON.stringify(result));
        saveFailed(false);
        if (track === "wood") {
          if (!coveOpen) setJustOpened("cove");
          localStorage.setItem(COVE_KEY, "1");
          setCoveOpen(true);
        }
        if (track === "cove") {
          if (!starOpen) setJustOpened("star");
          localStorage.setItem(STAR_KEY, "1");
          setStarOpen(true);
        }
        if (account.id === owner && account.starters?.includes(driver.tokenId))
          void submitRally(track, driver.tokenId, trackBook(result, track));
      } catch {
        saveFailed(true);
      }
      setMode("results");
      [523, 659, 784, 1047].forEach((n, i) => ping(n, 0.42, i * 0.11));
    }
  }
  const racing = mode !== "menu";
  const active = mode === "driving" || mode === "count";
  const car = race.cars[0];
  const tier = driftTier(race.charge);
  const rolling = !!(car.roulette && car.held);
  const held = rolling ? carousel[Math.floor(car.roulette * 19) % carousel.length] : nextItem(car);
  const look = held && itemLook(held, track);
  return (
    <main className={"rally " + (racing ? "on-road" : "in-garage")} onContextMenu={(e) => e.preventDefault()}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: false }}
        camera={{ fov: 56, near: 0.06, far: 350 }}
      >
        <Circuit
          paint={paints[paintIndex].hex}
          charm={charm}
          trailStyle={trailStyle}
          trace={replay.current}
          race={race}
          preview={!racing}
          ids={ids}
          advance={advance}
          mirror={mirror}
        />
      </Canvas>
      {!racing && (
        <>
          <div className="race-shade" />
          {team.length > 0 && <PortraitCanvas />}
          <Link className="race-btn exit" to="/start">
            ‹ My Guys
          </Link>
          <div className="race-stars">
            <StarsChip tone="game" />
          </div>
          <section className="race-title">
            <div className="race-label">
              <i /> {courses[track].name.toUpperCase()}
            </div>
            <h1>
              Finiboo
              <br />
              <span>Rally</span>
            </h1>
            {!team.length && <p>Guest driver · {name}</p>}
            {team.length > 0 && (
              <div className="rally-drivers" role="group" aria-label="Choose your driver">
                {team.map((f) => (
                  <button
                    key={f.tokenId}
                    aria-pressed={driver.tokenId === f.tokenId}
                    onClick={() => {
                      pickDriver(f);
                    }}
                  >
                    <span>
                      <Portrait f={f} />
                    </span>
                    {favorite === f.tokenId && <i aria-label="Your favourite">♥</i>}
                    <b>{displayFiniName(f)}</b>
                  </button>
                ))}
              </div>
            )}
            {justOpened && <div className="rally-unlocked">🎉 New course unlocked: {courses[justOpened].name}!</div>}
            <div className="rally-maps" role="group" aria-label="Choose a course">
              {(["wood", "cove", "star"] as const).map((t) => {
                const locked = (t === "cove" && !coveOpen) || (t === "star" && !starOpen);
                return (
                  <button key={t} className={`rally-map${justOpened === t ? " is-new" : ""}${t === "star" ? " is-space" : ""}`} aria-pressed={track === t} disabled={locked} onClick={() => { setJustOpened(null); selectTrack(t); }}>
                    <svg viewBox={mapBox(t)} aria-hidden="true">
                      <polygon points={mapPath(t)} fill="none" stroke={MAP_INK[t][0]} strokeWidth="16" strokeLinejoin="round" />
                      <polygon points={mapPath(t)} fill="none" stroke={MAP_INK[t][1]} strokeWidth="9" strokeLinejoin="round" />
                      {(() => { const p = courses[t].road(0); return <circle cx={-p.x} cy={-p.z} r="9" fill="#ff3156" stroke="#fff" strokeWidth="3" />; })()}
                    </svg>
                    <b>{courses[t].name}</b>
                    <small>{locked ? (t === "star" ? "🔒 Finish Coral Cove to unlock" : "🔒 Finish Acornwood to unlock") : MAP_NOTE[t]}</small>
                  </button>
                );
              })}
            </div>
            {tired && <p className="race-tired" role="status">{asleep} <Link to="/start">Feed {name}</Link></p>}
            <button className="race-btn race-start" disabled={tired} onClick={start}>
              Start race <span>➜</span>
            </button>
          </section>
          <div className="race-guide">
            <span>
              <b>↑</b> Gas　<b>← →</b> Steer
            </span>
            <span>
              <b>Space</b> Drift for blue, amber or pink sparks. Release to boost
            </span>
            <span>
              <b>E</b> Use item
            </span>
          </div>
        </>
      )}
      {active && (
        <>
          <div ref={mirror} className={"driver-mirror" + (race.charge === 1 ? " charged" : "")}>
            <span>{race.charge === 1 ? "RELEASE!" : name}</span>
          </div>
          <aside className="race-rank">
            <b>{ordinal[race.place]}</b>
            <span>
              Lap {race.lap} / {laps}
            </span>
          </aside>
          <button className="race-btn race-pause" aria-label="Pause" onClick={pause}>
            Ⅱ
          </button>
          <aside className="race-map">
            <svg viewBox="-10 -90 180 205">
              <polygon points={path} fill="none" stroke="#133552" strokeWidth="14" />
              <polygon points={path} fill="none" stroke="#fff1c9" strokeWidth="8" />
              {race.cars
                .map((c, i) => {
                  const p = courses[track].road(c.distance);
                  return (
                    <circle
                      key={i}
                      cx={-p.x}
                      cy={-p.z}
                      r={i ? 6 : 9}
                      fill={i ? "#75e7ff" : "#ff3156"}
                      stroke={i ? "#183453" : "white"}
                      strokeWidth="3"
                    />
                  );
                })
                .reverse()}
            </svg>
            <b>{clock(race.elapsed)}</b>
            {ghostPosition && (
              <small>
                {gap === 0 ? "Level with ghost" : Math.abs(gap) + (gap > 0 ? " m behind" : " m ahead")}
              </small>
            )}
          </aside>
          {mode === "count" ? (
            <div className="race-count" key={count}>
              {count}
              <small>
                {race.throttle
                  ? ignition.current > 2
                    ? "Too early · Release and retry"
                    : ignition.current >= 1.48
                      ? "Perfect · Keep holding!"
                      : "Keep holding!"
                  : count === 3
                    ? "Hold ↑ or Gas when 2 appears"
                    : count === 2
                      ? "Hold ↑ or Gas now!"
                      : "Hold ↑ or Gas"}
              </small>
              <div className="launch-bar">
                <i style={{ left: ((3 - timer.current) / 3) * 100 + "%" }} />
              </div>
            </div>
          ) : race.elapsed < 0.8 ? (
            <div className="race-count">
              GO!<small>{race.message || "Hold ↑ or Gas"}</small>
            </div>
          ) : race.notice > 0 ? (
            <div className="race-notice" key={race.event}>
              {race.message}
            </div>
          ) : null}
          {race.boost > 0 && <div className="race-speedlines" />}
          <div className="race-gauge">
            <span>
              {[0, 1, 2].map((i) => (
                <i key={i} className={i < car.chain ? "gold" : ""}>
                  ★
                </i>
              ))}
              　{Math.round(car.speed * 3.6)} km/h
            </span>
            <div>
              <i
                style={{
                  background: race.drifting ? driftColors[tier] : undefined,
                  width:
                    100 *
                      (race.drifting ? race.charge : race.boost ? Math.min(1, race.boost / 1.75) : race.draft) +
                    "%",
                }}
              />
            </div>
            <small>
              {mode === "count"
                ? ""
                : race.stall
                  ? "SPUTTER"
                  : car.pilot
                    ? "KITE"
                    : race.drifting && tier
                      ? ["", "BLUE · RELEASE", "AMBER · RELEASE", "MAX · RELEASE"][tier]
                      : race.boost
                        ? "TURBO"
                        : !race.throttle
                          ? "HOLD ↑ OR GAS"
                          : Math.abs(car.lane) > 5.7 && track !== "star"
                            ? "BACK TO THE ROAD"
                            : race.charge === 1
                              ? "RELEASE DRIFT"
                              : race.drifting
                                ? "CHARGING"
                                : race.draft
                                  ? "SLIPSTREAM"
                                  : "DRIFT ON BENDS"}
            </small>
          </div>
          <div className="race-steer">
            <button className="race-btn" aria-label="Steer left" {...bind("left")}>
              ◀
            </button>
            <button className="race-btn" aria-label="Steer right" {...bind("right")}>
              ▶
            </button>
          </div>
          {car.mist > 0 && <div className="rally-mist" />}
          {race.shots.some((s) => s.target === 0) && <div className="incoming">Incoming! Jump or shield</div>}
          <div className="race-actions">
            <button
              aria-label={rolling ? "Opening box" : (look?.description ?? "Empty item slot")}
              style={look ? { background: look.color } : {}}
              className={"race-btn race-item " + (car.held ?? "")}
              disabled={!car.held || rolling}
              {...bind("drop")}
            >
              {held ? (
                <>
                  <ItemIcon kind={held} ball={look?.ball} />
                  <strong>{rolling ? "…" : look?.name}</strong>
                  <em>
                    {rolling ? "Rolling" : items[held][0]}
                    {car.window ? " " + Math.ceil(car.window) + "s" : car.uses > 1 ? " ×" + car.uses : ""}
                  </em>
                </>
              ) : (
                "Box"
              )}
              <small>E</small>
            </button>
            <button className="race-btn race-drift" {...bind("drift")}>
              Drift<small>Space</small>
            </button>
            <button
              aria-label="Accelerate"
              className={"race-btn race-gas" + (race.throttle ? " pressed" : "")}
              {...bind("gas")}
            >
              Gas<small>↑ W</small>
            </button>
          </div>
        </>
      )}
      {!racing && (
        <button
          className="race-btn sound"
          onClick={() => {
            if (!sound) unlock();
            enable(!sound);
          }}
        >
          ♫ {sound ? "On" : "Off"}
        </button>
      )}
      {!racing && (
        <button
          className="race-btn kart-gear"
          aria-label={`Kart and cup settings (${activeCup.name} Cup)`}
          title="Kart & cup"
          onClick={() => garage.current?.showModal()}
        >
          ⚙
        </button>
      )}
      {(mode === "paused" || mode === "results") && (
        <div className="race-cover">
          <section>
            <div className="race-label">
              <i /> {courses[track].name.toUpperCase()}
            </div>
            {mode === "paused" ? (
              <>
                <h2>Pit stop</h2>
                <button
                  className="race-btn"
                  onClick={() => {
                    if (!sound) unlock();
                    enable(!sound);
                  }}
                >
                  Sound {sound ? "on" : "off"}
                </button>
                <p>
                  Hold ↑ or W for gas. On touch, slide up from Gas to drift and slide back to boost. Steer with
                  ← → or A / D. Hold Space on a bend. Release on blue, amber or pink sparks for a bigger turbo
                  at each colour. Collect three stars or follow closely behind a rival to earn turbo. Watch for
                  traps!
                </p>
                <p>
                  Hold Gas as 2 appears for a fast start. Collect a box and tap it or press E to use your item.
                </p>
                <button className="race-btn" onClick={() => guide.current?.showModal()}>
                  Item guide
                </button>
                <button className="race-btn race-start" onClick={resume}>
                  Resume
                </button>
              </>
            ) : (
              <>
                <h2>{medal[race.place] ? medal[race.place] + " medal!" : ordinal[race.place] + " place"}</h2>
                <p>
                  {name} · {ordinal[race.place]} of 5 · {car.coins} track{" "}
                  {car.coins === 1 ? "pickup" : "pickups"}
                </p>
                <b>
                  {clock(race.elapsed)}{" "}
                  {record ? "· New cup best!" : prior && "· Cup best " + clock(prior.time)}
                </b>
                {reward > 0 && <p className="rally-earned">+{reward} ⭐{unlockText ? " · " + unlockText : ""}</p>}
                <ol className="rally-ranking" aria-label="Race results">
                  {race.cars
                    .map((kart, i) => ({ kart, i }))
                    .sort((a, b) =>
                      a.kart.finishTime && b.kart.finishTime
                        ? a.kart.finishTime - b.kart.finishTime
                        : a.kart.finishTime ? -1 : b.kart.finishTime ? 1 : b.kart.distance - a.kart.distance,
                    )
                    .map(({ kart, i }, place) => (
                      <li key={ids[i]} className={i === 0 ? "is-you" : ""}>
                        <span className="rally-ranking__place">{["🥇", "🥈", "🥉"][place] ?? place + 1}</span>
                        <b>{i ? roster.find((f) => f.tokenId === ids[i])?.name ?? "Rival" : name + " (you)"}</b>
                        <span>{kart.finishTime ? clock(kart.finishTime) : "still racing"}</span>
                        <span>⭐ {kart.coins}</span>
                      </li>
                    ))}
                </ol>
                {failed && <p>Storage unavailable. This result is only saved for this visit.</p>}
                <button
                  className="race-btn race-start"
                  onClick={() => {
                    clear();
                    Object.assign(race, newRace(Math.floor(Math.random() * 4294967296), cup, track));
                    setMode("menu");
                  }}
                >
                  Continue ➜
                </button>
                {tired && <p>{asleep}</p>}
                <button className="race-btn" disabled={tired} onClick={start}>
                  Race again
                </button>
              </>
            )}
            {mode === "paused" && (
              <button
                className="race-btn"
                onClick={() => {
                  clear();
                  Object.assign(race, newRace(Math.floor(Math.random() * 4294967296), cup, track));
                  setMode("menu");
                }}
              >
                Back to grid
              </button>
            )}
            <Link to={track === "wood" ? "/leaderboard?board=race" : `/leaderboard?track=${track}#rally`}>
              Race leaderboard →
            </Link>
            <Link to="/start">My Guys</Link>
          </section>
        </div>
      )}
      <dialog ref={garage} className="rally-guide garage-menu">
        <header>
          <b>Race setup</b>
          <button className="race-btn" onClick={() => garage.current?.close()}>
            Done
          </button>
        </header>
        <h3>{courses[track].name}</h3>
        <p>
          {track === "star"
            ? "Swoop past the ringed planet and dodge moon pebbles. Don't fall off the edge!"
            : track === "cove"
            ? "Ride the banked turns and aim for orange tide boosts on the causeway."
            : "Climb the orchard hill and fly through the falls."}
        </p>
        <h3>Cup</h3>
        <p>
          Racing your own Finiboo costs {RACE_ENERGY} ⚡, the same energy as cups. No energy, no racing: they rest, or have a treat. Harder cups pay more.
        </p>
        {cups.map((c, i) => (
          <button key={c.name} aria-pressed={cup === i} disabled={runs < c.unlock} onClick={() => setCup(i)}>
            {c.name} ·{" "}
            {runs < c.unlock
              ? "🔒 finish " + (c.unlock - runs) + " more " + (c.unlock - runs === 1 ? "race" : "races")
              : book?.cups?.[cupSlot(track, i)]
                ? ordinal[book.cups[cupSlot(track, i)].place] + " · " + clock(book.cups[cupSlot(track, i)].time)
                : ["Easy", "Medium", "Hard"][i]}
          </button>
        ))}
        <label>
          <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} /> Race against my best time (ghost kart)
        </label>
        <h3>Kart colours</h3>
        {paints.map((p, i) => (
          <button
            key={p.name}
            disabled={runs < p.unlock}
            aria-pressed={paintIndex === i}
            onClick={() => {
              setPaint(i);
              if (book) {
                try {
                  localStorage.setItem(key, JSON.stringify({ ...book, paint: i }));
                } catch {
                  saveFailed(true);
                }
              }
            }}
          >
            <i style={{ background: p.hex }} />
            {p.name}
            {runs < p.unlock ? " · 🔒 " + (p.unlock - runs) + (p.unlock - runs === 1 ? " more race" : " more races") : ""}
          </button>
        ))}
        <h3>Collectibles</h3>
        <p>Charms and trails are shared by all your Finiboos. Earn some by racing, buy the rest with Stars.</p>
        <div className="rally-closet" role="group" aria-label="Antenna charm">
          {(Object.keys(charms) as Charm[]).map((id) => {
            const c = charms[id],
              owned = hasItem(closet, books, "charm", id);
            return (
              <button
                key={id}
                aria-pressed={charm === id}
                disabled={!owned && (!c.stars || !team.length || balance < c.stars)}
                onClick={() => wear("charm", id)}
              >
                <i>{c.icon}</i>
                {c.name}
                {!owned && <small>{c.stars ? c.stars + " ⭐" : "🔒 " + c.earn}</small>}
              </button>
            );
          })}
        </div>
        <div className="rally-closet" role="group" aria-label="Turbo trail">
          {(Object.keys(trails) as TrailStyle[]).map((id) => {
            const c = trails[id],
              owned = hasItem(closet, books, "trail", id);
            return (
              <button
                key={id}
                aria-pressed={trailStyle === id}
                disabled={!owned && (!c.stars || !team.length || balance < c.stars)}
                onClick={() => wear("trail", id)}
              >
                <i style={{ background: `linear-gradient(90deg, ${c.colors.join(",")})` }} />
                {c.name} trail
                {!owned && <small>{c.stars ? c.stars + " ⭐" : "🔒 " + c.earn}</small>}
              </button>
            );
          })}
        </div>
        <h3>Prizes · {activeCup.name} Cup</h3>
        <p>{[1, 2, 3, 4, 5].map((p) => ordinal[p] + " +" + placePrize(p, cup)).join(" · ")} ⭐</p>
        <p>
          First win +{BONUS.firstWin} · first podium +{BONUS.firstPodium} · new cup record +{BONUS.personalBest} · beat
          your ghost +{BONUS.ghost}. Winners find a 🍪, podiums a 🍓.{" "}
          {puffedOut(5, cup)
            ? "Finishing last here costs 1 extra ⚡."
            : "Meadow is gentle: last place never costs extra energy."}{" "}
          A 3-card pack is {PACK_COST_STARS} ⭐.
        </p>
        {!team.length && <Link to="/start">Guest practice · Choose a team to earn Stars →</Link>}
      </dialog>
      <dialog ref={guide} className="rally-guide">
        <header>
          <b>Field guide · {Object.keys(items).length} items</b>
          <button className="race-btn" onClick={() => guide.current?.close()}>
            Done
          </button>
        </header>
        <p>
          Collect a box, then tap your item or press E. The further behind you fall, the more likely you are to
          find a comeback item.
        </p>
        {(Object.keys(items) as Item[]).map((k) => {
          const info = itemLook(k, track);
          return (
            <article key={k}>
              <ItemIcon kind={k} ball={info.ball} />
              <b style={{ background: info.color }}>{info.name}</b>
              <span>{info.description}</span>
            </article>
          );
        })}
      </dialog>
    </main>
  );
}
