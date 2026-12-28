import { PlayMore } from "../components/versus/PlayMore";
import { driftTier } from "../game/rally/handling";
import { cupSlot, trackBook, ghostAt, cups, paints, settle, placePrize, racePay, RACE_ENERGY, type Trace } from "../game/rally/career";
import { fullLeft, LATER, payWords, shareOf } from "../game/fullPay";
import { useEnergy } from "../state/energyStore";
import { GEAR, GEAR_RACES } from "../game/gear";
import { ItemIcon as GearPicture } from "../components/ItemIcon";
import { formatWait, MAX_ENERGY, msToNext, type SnackKind } from "../game/energy";
import { StarsChip } from "../components/StarsChip";
import { createScore } from "../game/rally/score";
import { altitude } from "../components/rally/Kart";
import { careers, raced, readRecord, recordKey } from "../game/rally/records";
import { sendTimes } from "../lib/rallyBoard";
import { RaceButtons, ThumbSteering, useTouch, type Lesson } from "../components/rally/RaceControls";
import { Glitter, icons, ItemGuide, RaceSheet } from "../components/rally/RaceMenus";
import { items, ITEM_SAYS, nextItem, type Item } from "../game/rally/items";
import { useMemo, useEffect, useRef, useState, type CSSProperties } from "react";
import { Portrait, PortraitCanvas } from "../components/three/RunPortraits";
import { Link, useSearchParams } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useDaily } from "../state/dailyStore";
import { remember } from "../state/diaryStore";
import { useDojoCareer } from "../state/dojoStore";
import { syncLeague } from "../hooks/useLeagueGroup";
import { displayFiniName } from "../state/finiNamesStore";
import { roster } from "../game/run/roster";
import { launch, clock, laps, newRace, step } from "../game/rally/race";
import { length, courses, type Track } from "../game/rally/course";
import { edgeOf, edgeWords, freshen } from "../world/edge";
import { Circuit } from "../components/rally/Circuit";
import { LiveScore } from "../components/versus/LiveScore";
import { duelTrack, type RacePlay } from "../game/rally/duel";
import { useDuel } from "../hooks/useDuel";
import { GAMES } from "../live/table";
import type { Port } from "../live/useTable";
import "./rally.css";

type Mode = "menu" | "count" | "driving" | "paused" | "results";
const carousel = Object.keys(items) as Item[];
const ordinal = ["", "1st", "2nd", "3rd", "4th", "5th"];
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
/** What each course is called here, and the light behind its map. */
const COURSE: Record<Track, { name: string; rays: [string, string]; first?: string }> = {
  wood: { name: "Acornwood", rays: ["#d9771f", "#ea9236"] },
  cove: { name: "Coral Cove", rays: ["#1f9fd6", "#40b5e6"], first: "Finish Acornwood" },
  star: { name: "Starlight", rays: ["#5b3fe0", "#7257f2"], first: "Finish Coral Cove" },
};
/** What this person has already done in a race, so the tips for it stay away. */
const LEARNED = "fini.rally.learned", SIDES = "fini.rally.swapSides", LEVEL = "fini.rally.level";
const saved = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const save = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* it just shows again next time */ } };
const mapBox = (track: Track) => {
  const pts = Array.from({ length: 150 }, (_, i) => courses[track].road((i / 150) * length));
  const xs = pts.map((p) => -p.x), zs = pts.map((p) => -p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const pad = 14;
  return `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}`;
};

/** `port` is there when this is a race against a friend who is there now. */
export function RallyPage({ port }: { port?: Port<RacePlay> }) {
  const account = useAccount((s) => s.id),
    starters = useAccount((s) => s.starters);
  const { load, bestBud, accountId } = useBestBud();
  useEffect(() => {
    if (accountId !== account) load(account);
  }, [load, account, accountId]);
  const team = (port?.own ?? starters ?? []).flatMap((id) => roster.filter((f) => f.tokenId === id));
  const favorite = account === accountId ? bestBud : null;
  return (
    <Rally
      key={JSON.stringify([account, starters, favorite])}
      team={team}
      favorite={favorite}
      owner={starters?.length ? (account ?? "guest") : "loaner"}
      port={port}
    />
  );
}

function Rally({ team, favorite, owner, port }: { team: typeof roster; favorite: number | null; owner: string; port?: Port<RacePlay> }) {
  const [driver, choose] = useState(
    () => { const awake = team.filter((f) => useEnergy.getState().energyOf(f.tokenId)); return awake.find((f) => f.tokenId === favorite) ?? awake[0] ?? team[0] ?? roster.find((f) => f.tokenId === 1214)!; },
  );
  const ids = port ? [driver.tokenId, port.theirs?.driver ?? port.faces?.[0] ?? 1083] : [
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
  const track: Track = port ? duelTrack(port.code, port.round) : asked === "star" && starOpen ? "star" : asked === "cove" && coveOpen ? "cove" : "wood";
  const [race] = useState(() => newRace(1, 0, track));
  // Local testing only: lets a script see where the kart is.
  if (import.meta.env.DEV) Object.assign(window, { rally: race });
  const duel = useDuel(port, race);
  const path = useMemo(() => mapPath(track), [track]);
  function selectTrack(value: Track) {
    Object.assign(race, newRace(1, cup, value));
    changeSearch({ track: value }, { replace: true });
  }
  // Harder races and paint open with every race they finish, whoever drives.
  const [runs, setRuns] = useState(() => raced(owner));
  const [cup, setCup] = useState(() => (runs >= (cups[Number(saved(LEVEL))]?.unlock ?? Infinity) ? Number(saved(LEVEL)) : 0)),
    [paint, setPaint] = useState(book?.paint ?? 0),
    [ghost, setGhost] = useState(true);
  const [reward, setReward] = useState(0),
    [less, setLess] = useState(false),
    left = useDojoCareer((s) => fullLeft(s.paid));
  const [points, setPoints] = useState(0);
  const [prizeSnack, setPrizeSnack] = useState<SnackKind | null>(null);
  // Your own drivers pay ⚡ to race for Stars. A borrowed one, before you have a team, practises for records only.
  const paid = useRef(false);
  const ownsDriver = useAccount((s) => s.id === owner && !!s.starters?.includes(driver.tokenId));
  const energy = useEnergy(), tired = ownsDriver && !energy.energyOf(driver.tokenId);
  const asleep = `${name} is asleep. Up in ${formatWait(msToNext(energy.energy[driver.tokenId], Date.now()))}, or sooner with a treat.`;
  // A battle cup uses gear up; in races it lasts for GEAR_RACES.
  const worn = ownsDriver ? energy.equipped[driver.tokenId] : undefined,
    wearing = worn ? GEAR[worn].race : null,
    lasts = worn ? GEAR_RACES - (energy.worn[worn] ?? 0) : 0;
  // How the thing they're linked to is doing today.
  const [says, setSays] = useState("");
  useEffect(() => {
    const id = driver.tokenId;
    let here = true;
    setSays(ownsDriver ? edgeWords(id) : "");
    if (ownsDriver) void freshen([id]).then(() => here && setSays(edgeWords(id)));
    return () => {
      here = false;
    };
  }, [driver.tokenId, ownsDriver]);
  const [unlockText, setUnlockText] = useState("");
  const garage = useRef<HTMLDialogElement>(null);
  const trace = useRef<Trace>([]),
    replay = useRef<Trace>([]);
  const score = useRef<ReturnType<typeof createScore> | null>(null);
  const prior = book?.cups?.[cupSlot(track, cup)];
  const paintIndex = paints[paint]?.unlock <= runs ? paint : 0;
  const ghostPosition = ghostAt(replay.current, race.elapsed);
  const gap = ghostPosition ? Math.round(ghostPosition.distance - race.cars[0].distance) : 0;
  function pickDriver(f: typeof driver) {
    const next = readRecord(recordKey(owner, f.tokenId));
    choose(f);
    setBook(next);
    setPaint(next?.paint ?? 0);
    duel?.pick(f.tokenId);
  }
  const [mode, setMode] = useState<Mode>("menu");
  const guide = useRef<HTMLDialogElement>(null);
  const ignition = useRef(0);
  const touch = useTouch(),
    stick = useRef(0),
    again = useRef(0); // after a pause on a phone: seconds to get your thumbs back
  const [swapped, swapSides] = useState(() => saved(SIDES) === "1");
  const learned = useRef(new Set(saved(LEARNED).split(" "))),
    steered = useRef(0),
    lesson = useRef<Lesson>(null);
  function learn(what: "steer" | "drift" | "item") {
    if (learned.current.has(what)) return;
    learned.current.add(what);
    save(LEARNED, [...learned.current].join(" ").trim());
  }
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
    stick.current = 0;
    again.current = 0;
  }
  function start() {
    if (duel) {
      paid.current = false;
      replay.current = [];
      trace.current = [[0, 0, 0, 0]];
      duel.start();
      clear();
      timer.current = 3;
      pending.current = 0;
      showCount(3);
      ping(430);
      return setMode("count");
    }
    if (sound) unlock();
    // Same ⚡ pool as cups: every race costs energy, and nobody races without any.
    paid.current = ownsDriver && !useEnergy.getState().enterCup([driver.tokenId]).length;
    if (ownsDriver && !paid.current) return;
    replay.current = ghost ? (prior?.trace ?? []) : [];
    trace.current = [[0, 0, 0, 0]];
    Object.assign(
      race,
      newRace(ghost && prior?.trace.length ? prior.seed : Math.floor(Math.random() * 4294967296), cup, track, wearing ?? {}, ownsDriver ? edgeOf(driver.tokenId) : 0),
    );
    if (worn) energy.raceInGear(driver.tokenId);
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
  const together = !!duel?.both && !duel.mine.at && duel.mine.done === undefined;
  useEffect(() => {
    if (together && mode === "menu") start();
  }, [together, mode]);
  // The page was loaded again in the middle of a race: that one is lost.
  const dropped = !!duel?.mine.at && mode === "menu";
  useEffect(() => {
    if (!dropped) return;
    if (duel!.mine.done === undefined) duel!.out();
    setMode("results");
  }, [dropped]);
  // Out of time.
  const late = duel?.call === 0;
  useEffect(() => {
    if (!late || mode !== "driving") return;
    clear();
    duel!.out();
    setMode("results");
  }, [late, mode]);
  function pause() {
    // Nobody can stop a race that somebody else is in.
    if (duel) return clear();
    clear();
    setMode("paused");
  }
  function resume() {
    clear();
    if (sound) unlock();
    if (touch && !timer.current) again.current = 1.2;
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
    document.addEventListener("visibilitychange", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", blur);
    };
  }, [mode]);
  /** The two round buttons. While the lights count down, Drift is the rev button; after that it needs a fresh press. */
  function press(what: "drift" | "drop", down: boolean) {
    if (what === "drop") {
      if (down) drop.current = true;
    } else if (!down) {
      keys.current.delete("gas");
      keys.current.delete("drift");
    } else keys.current.add(mode === "count" ? "gas" : "drift");
  }
  function advance(dt: number) {
    score.current?.update(race, driver.tokenId, sound && (mode === "count" || mode === "driving"));
    // On a phone the kart drives itself: thumbs have steering, drifting and items to think about.
    const gas = keys.current.has("ArrowUp") || keys.current.has("KeyW") || keys.current.has("gas") || (touch && mode === "driving");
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
        duel?.go();
        setMode("driving");
      }
      return;
    }
    if (mode !== "driving" || race.finished) return;
    if (again.current > 0) {
      again.current -= Math.min(dt, 0.16);
      update((t) => t + 1);
      return;
    }
    const pressed = (...codes: string[]) => codes.some((code) => keys.current.has(code));
    const steer = Number(pressed("ArrowRight", "KeyD")) - Number(pressed("ArrowLeft", "KeyA")) || stick.current;
    const drift = pressed("Space", "ShiftLeft", "ShiftRight", "drift", "second");
    const charge = race.charge,
      using = drop.current && race.cars[0].held && !race.cars[0].roulette;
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
    if (!race.finished) duel?.tick();
    if (steer && (steered.current += dt) > 0.7) learn("steer");
    if (driftTier(charge) && !race.charge && race.boost > 0) learn("drift");
    if (using) learn("item");
    if (driftTier(race.charge) > driftTier(charge)) navigator.vibrate?.(12);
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
      const kart = race.cars[0],
        known = learned.current;
      // A bend needs drifting from a little before it starts.
      const bending = [0, 6, 12].some((n) => Math.abs(courses[track].bend(kart.distance + n)) > 0.02);
      lesson.current = !known.has("steer")
        ? "steer"
        : kart.held && !kart.roulette && !known.has("item")
          ? "item"
          : known.has("drift")
            ? null
            : driftTier(race.charge)
              ? "release"
              : race.drifting || (bending && kart.speed > 13 && !kart.air)
                ? "drift"
                : null;
      update((t) => t + 1);
      hud.current = 0;
    }
    if (race.finished) {
      clear();
      if (duel) {
        duel.home();
        setMode("results");
        return [523, 659, 784, 1047].forEach((n, i) => ping(n, 0.42, i * 0.11));
      }
      const ghostTime = replay.current.length ? replay.current[replay.current.length - 1][0] : 0;
      const { book: result, pay, best } = settle(book, race, trace.current, paintIndex, ghostTime, careers(owner));
      const account = useAccount.getState();
      const counts = paid.current && account.id === owner && !!account.starters?.includes(driver.tokenId),
        share = counts ? useDojoCareer.getState().payRace() : 0,
        earned = share ? racePay(pay.lines, share) : 0;
      setPoints(counts ? useDojoCareer.getState().recordRace({ at: Date.now(), fini: driver.tokenId, track, cup, place: race.place, time: race.elapsed }) : 0);
      if (counts) {
        if (race.place === 1) {
          useDaily.getState().bump("win1");
          useDaily.getState().bump("win2");
        }
        const where = COURSE[track].name;
        if (race.place === 1) remember("race-win", "🏁", `I won the race at ${where} today. I had my eyes open for most of it.`, [driver.tokenId]);
        else if (race.place <= 3) remember("race", "🏁", `Came ${race.place === 2 ? "second" : "third"} at ${where}. The kart wanted to go left. I wanted to go right. We talked it over.`, [driver.tokenId]);
        else remember("race-loss", "🏁", `Came ${race.place === 4 ? "fourth" : "last"} at ${where}. I saw more of the scenery than anyone.`, [driver.tokenId]);
        void syncLeague();
        account.addStars(earned);
        if (pay.snack) useEnergy.getState().addSnacks([pay.snack]);
        if (pay.tired) useEnergy.getState().loseCup([driver.tokenId]);
      }
      setReward(earned);
      setLess(share > 0 && share < 1);
      setPrizeSnack(earned ? pay.snack : null);
      setRuns(runs + 1);
      setUnlockText(
        [
          ...cups.filter((c) => c.unlock === runs + 1).map((c) => ["Easy", "Medium", "Hard"][cups.indexOf(c)] + " races are open"),
          ...paints.filter((c) => c.unlock === runs + 1).map((c) => c.name + " paint is yours"),
        ]
          .filter(Boolean)
          .join(". "),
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
          void sendTimes(owner);
      } catch {
        saveFailed(true);
      }
      setMode("results");
      [523, 659, 784, 1047].forEach((n, i) => ping(n, 0.42, i * 0.11));
    }
  }
  const active = mode === "driving" || mode === "count";
  const car = race.cars[0];
  const rolling = !!(car.roulette && car.held);
  const held = rolling ? carousel[Math.floor(car.roulette * 19) % carousel.length] : nextItem(car);
  const rows = race.cars
    .map((kart, i) => ({ kart, i }))
    .sort((a, b) =>
      a.kart.finishTime && b.kart.finishTime
        ? a.kart.finishTime - b.kart.finishTime
        : a.kart.finishTime ? -1 : b.kart.finishTime ? 1 : b.kart.distance - a.kart.distance,
    );
  function leave() {
    clear();
    Object.assign(race, newRace(Math.floor(Math.random() * 4294967296), cup, track));
    setMode("menu");
  }
  const soundButton = (
    <button
      className="race-round"
      aria-label={sound ? "Turn the sound off" : "Turn the sound on"}
      onClick={() => {
        if (!sound) unlock();
        enable(!sound);
      }}
    >
      {sound ? icons.sound : icons.mute}
    </button>
  );
  const itemsButton = (
    <button className="race-round" aria-label="What the items do" onClick={() => guide.current?.showModal()}>
      {icons.box}
    </button>
  );
  const feedThem = tired && (
    <p className="race-tired" role="status">
      {asleep} <Link to={`/start?feed=${driver.tokenId}`}>Feed {name}</Link>
    </p>
  );
  return (
    <main
      className={`rally is-${mode} is-${track}${touch ? " is-touch" : ""}${swapped ? " is-swapped" : ""}`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: true, alpha: false }} camera={{ fov: 56, near: 0.06, far: 350 }}>
        <Circuit
          paint={paints[paintIndex].hex}
          trace={replay.current}
          race={race}
          view={mode === "menu" ? "menu" : mode === "paused" ? "paused" : mode === "results" ? "won" : "race"}
          ids={ids}
          advance={advance}
          mirror={mirror}
        />
      </Canvas>

      {duel && mode === "menu" && (
        <>
          <div className="race-shade" />
          <Glitter world={track} />
          {team.length > 0 && <PortraitCanvas />}
          <header className="race-top is-live">
            <LiveScore score={duel.score} />
          </header>
          <h1 className="race-loud race-title">{COURSE[track].name}</h1>
          <section className="race-pick">
            <p className="race-says" role="status">
              {!duel.here ? "Your friend's connection dropped. Hold on a moment." : duel.mine.ready ? "You're ready. They're still choosing." : duel.left <= 10 ? `${duel.left} seconds left.` : GAMES.race.goal}
            </p>
            {team.length > 0 && (
              <div className="race-drivers" role="group" aria-label="Who drives">
                {team.map((f) => (
                  <button key={f.tokenId} aria-pressed={driver.tokenId === f.tokenId} disabled={duel.mine.ready} onClick={() => pickDriver(f)}>
                    <span>
                      <Portrait f={f} />
                    </span>
                    <b>{displayFiniName(f)}</b>
                  </button>
                ))}
              </div>
            )}
            <button
              className="race-go"
              disabled={duel.mine.ready}
              onClick={() => {
                if (sound) unlock();
                duel.ready();
              }}
            >
              <span className="race-loud">Ready</span>
            </button>
            <button className="race-leave" onClick={duel.leave}>
              Leave
            </button>
          </section>
        </>
      )}
      {!duel && mode === "menu" && (
        <>
          <div className="race-shade" />
          <Glitter world={track} />
          {team.length > 0 && <PortraitCanvas />}
          <header className="race-top">
            <Link className="race-round" to="/start" aria-label="Back to My Guys">
              {icons.back}
            </Link>
            <StarsChip tone="game" />
            <Link className="race-round" to={`/leaderboard?track=${track}#rally`} aria-label="Fastest times">
              {icons.cup}
            </Link>
            <button className="race-round" aria-label="Your kart" onClick={() => garage.current?.showModal()}>
              {icons.kart}
            </button>
          </header>
          <h1 className="race-loud race-title" key={track}>
            {COURSE[track].name}
          </h1>
          <section className="race-pick">
            {team.length > 0 && (
              <div className="race-drivers" role="group" aria-label="Who drives">
                {team.map((f) => {
                  const left = energy.energyOf(f.tokenId);
                  return (
                    <button key={f.tokenId} aria-pressed={driver.tokenId === f.tokenId} onClick={() => pickDriver(f)}>
                      <span>
                        <Portrait f={f} />
                      </span>
                      {energy.equipped[f.tokenId] && <GearPicture id={energy.equipped[f.tokenId]!} />}
                      <b>{displayFiniName(f)}</b>
                      <i className="race-energy" role="img" aria-label={`Energy ${left} of ${MAX_ENERGY}`}>
                        {Array.from({ length: MAX_ENERGY }, (_, n) => (
                          <i key={n} className={n < left ? "is-on" : ""} />
                        ))}
                      </i>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="race-courses" role="group" aria-label="Choose a course">
              {(["wood", "cove", "star"] as const).map((t) => {
                const locked = (t === "cove" && !coveOpen) || (t === "star" && !starOpen);
                const { name: title, rays, first } = COURSE[t];
                return (
                  <button
                    key={t}
                    className={justOpened === t ? "is-new" : undefined}
                    aria-pressed={track === t}
                    disabled={locked}
                    style={{ "--ray": rays[0], "--ray2": rays[1] } as CSSProperties}
                    onClick={() => {
                      setJustOpened(null);
                      selectTrack(t);
                    }}
                  >
                    <svg viewBox={mapBox(t)} aria-hidden="true">
                      <polygon points={mapPath(t)} />
                      <polygon points={mapPath(t)} />
                    </svg>
                    {locked && icons.lock}
                    {t === "wood" && <img src="/items/acorn.webp" alt="" />}
                    <b>{locked ? first : title}</b>
                  </button>
                );
              })}
            </div>
            {says && !tired && <p className="race-says">{says}</p>}
            {wearing && !tired && (
              <p className="race-worn">
                <GearPicture id={worn!} />
                <span>
                  {wearing.words} <small>{lasts === 1 ? "Last race" : `${lasts} races left`}</small>
                </span>
              </p>
            )}
            {feedThem}
            <button className="race-go" disabled={tired} onClick={start}>
              <span className="race-loud">Race</span>
              {ownsDriver && <small>{payWords(left)}</small>}
            </button>
            <PlayMore />
          </section>
        </>
      )}

      {active && (
        <>
          {touch && <ThumbSteering stick={stick} keys={keys} teach={mode === "driving" && lesson.current === "steer"} />}
          <div ref={mirror} className="driver-mirror" />
          <aside className="race-rank">
            <b className="race-loud">{ordinal[race.place]}</b>
            <span className="race-laps" role="img" aria-label={`Lap ${race.lap} of ${laps}`}>
              {Array.from({ length: laps }, (_, i) => (
                <i key={i}>
                  <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, car.distance / length - i))})` }} />
                </i>
              ))}
            </span>
            <span className="race-chain" role="img" aria-label={`${car.chain} of 3 stars to a turbo`}>
              {[0, 1, 2].map((i) => (
                <i key={i} className={i < car.chain ? "is-on" : ""} />
              ))}
            </span>
          </aside>
          <aside className="race-side">
            {!duel && (
              <button className="race-round" aria-label="Pause" onClick={pause}>
                {icons.pause}
              </button>
            )}
            <svg viewBox="-10 -90 180 205" aria-hidden="true">
              <polygon points={path} />
              <polygon points={path} />
              {race.cars
                .map((c, i) => {
                  const p = courses[track].road(c.distance);
                  return <circle key={i} cx={-p.x} cy={-p.z} r={i ? 6 : 11} className={i ? undefined : "is-you"} />;
                })
                .reverse()}
            </svg>
            <b>{clock(race.elapsed)}</b>
            {ghostPosition && <small>{gap === 0 ? "Level" : Math.abs(gap) + (gap > 0 ? " m behind" : " m ahead")}</small>}
          </aside>
          {again.current > 0 ? (
            <div className="race-shout race-loud">Ready?</div>
          ) : mode === "count" ? (
            <div className="race-shout race-count" key={count}>
              <b className="race-loud">{count}</b>
              <small>
                {race.throttle
                  ? ignition.current > 2
                    ? "Too soon. Let go, then hold again"
                    : "Keep holding"
                  : `Hold ${touch ? "Go" : "↑"} when you see 2`}
              </small>
              <div className="race-launch">
                <i style={{ left: ((3 - timer.current) / 3) * 100 + "%" }} />
              </div>
            </div>
          ) : race.elapsed < 0.8 ? (
            <div className="race-shout">
              <b className="race-loud">Go!</b>
              {(race.message || !touch) && <small>{race.message || "Hold ↑"}</small>}
            </div>
          ) : race.notice > 0 ? (
            <div className="race-shout race-notice race-loud" key={race.event}>
              {race.message.split(ITEM_SAYS)[0]}
              {race.message.includes(ITEM_SAYS) && <small>{race.message.split(ITEM_SAYS)[1]}</small>}
            </div>
          ) : null}
          {duel?.call != null && <div className="race-word is-danger">They’re home. {duel.call} seconds left</div>}
          {race.boost > 0 && <div className="race-speedlines" />}
          {car.mist > 0 && <div className="rally-mist" />}
          {race.shots.some((s) => s.target === 0) && <div className="race-word is-danger">Look out behind!</div>}
          {race.draft > 0.15 && !race.boost && <div className="race-word">Stay behind them for a boost</div>}
          {mode === "driving" && race.elapsed > 1 && !race.throttle && !race.boost && <div className="race-word">Hold ↑ to go</div>}
          {!touch && lesson.current === "steer" && mode === "driving" && race.elapsed > 0.8 && race.throttle && (
            <div className="race-word">← → to steer</div>
          )}
          <RaceButtons
            race={race}
            held={held}
            rolling={rolling}
            revving={mode === "count"}
            touch={touch}
            lesson={mode === "driving" ? lesson.current : null}
            press={press}
          />
        </>
      )}

      {mode === "paused" && (
        <section className="race-panel">
          <h2 className="race-loud">Paused</h2>
          <button className="race-go" onClick={resume}>
            <span className="race-loud">Keep going</span>
          </button>
          <div className="race-two">
            <button className="race-plain" disabled={tired} onClick={start}>
              Start again
              {ownsDriver && <small>Uses {RACE_ENERGY} energy</small>}
            </button>
            <button className="race-plain" onClick={leave}>
              Leave race
            </button>
          </div>
          <div className="race-extras">
            {soundButton}
            {itemsButton}
            {touch && (
              <button
                className="race-round"
                aria-label="Swap the buttons to the other side"
                aria-pressed={swapped}
                onClick={() => {
                  swapSides(!swapped);
                  save(SIDES, swapped ? "" : "1");
                }}
              >
                {icons.hands}
              </button>
            )}
          </div>
        </section>
      )}

      {duel && mode === "results" && (
        <>
          {duel.winner !== "them" && <Glitter world={track} count={duel.winner ? 34 : 12} falling />}
          <h2 className="race-loud race-place is-words">{!duel.winner ? "Home!" : duel.winner === "you" ? "You won!" : duel.winner === "them" ? "They won" : "A draw"}</h2>
          <section className="race-panel">
            <header className="race-top is-live">
              <LiveScore score={duel.score} />
            </header>
            <ol className="race-order" aria-label="How you both finished">
              {[
                { you: true, id: ids[0], done: duel.mine.done },
                { you: false, id: ids[1], done: duel.theirs?.done },
              ]
                .sort((a, b) => (a.done || 9999) - (b.done || 9999))
                .map(({ you, id, done }, i) => (
                  <li key={you ? "you" : "them"} className={you ? "is-you" : ""}>
                    <i>{i + 1}</i>
                    <b>{you ? `Your ${name}` : `Their ${roster.find((f) => f.tokenId === id)!.name}`}</b>
                    <span>{done ? clock(done) : done === 0 || !duel.here ? "Didn’t finish" : "Still racing"}</span>
                  </li>
                ))}
            </ol>
            {duel.keen && <p className="race-news">Your friend is ready for the next one</p>}
            <button className="race-go" disabled={!duel.winner} onClick={duel.next}>
              <span className="race-loud">Next</span>
            </button>
            <button className="race-leave" onClick={duel.leave}>
              Leave
            </button>
          </section>
        </>
      )}
      {!duel && mode === "results" && (
        <>
          <Glitter world={track} count={race.place <= 3 ? 34 : 12} falling />
          <h2 className="race-loud race-place">{ordinal[race.place]}</h2>
          <section className="race-panel">
            <div className="race-prize">
              {reward > 0 && (
                <b>
                  <StarShape /> +{reward}
                </b>
              )}
              {prizeSnack && (
                <b>
                  <img src={`/items/${prizeSnack}.webp`} alt={prizeSnack === "acorn" ? "Acorn" : "Berry"} /> +1
                </b>
              )}
              {points > 0 && (
                <b>
                  {icons.cup} +{points}
                  <i className="sr-only"> points this week</i>
                </b>
              )}
              {less && <p>A quarter, after your first five today</p>}
              <span>
                {clock(race.elapsed)}
                <small>{Object.keys(race.gear).length > 0 ? "Best times are set without gear" : record ? "Your best yet" : prior ? "Best " + clock(prior.time) : ""}</small>
              </span>
            </div>
            <ol className="race-order" aria-label="How everyone finished">
              {rows.map(({ kart, i }, place) => (
                <li key={ids[i]} className={i === 0 ? "is-you" : ""}>
                  <i>{place + 1}</i>
                  <b>{i ? roster.find((f) => f.tokenId === ids[i])?.name ?? "Rival" : name}</b>
                  <span>{kart.finishTime ? clock(kart.finishTime) : ""}</span>
                </li>
              ))}
            </ol>
            {(justOpened || unlockText) && (
              <p className="race-news">{[justOpened && `${COURSE[justOpened].name} is open`, unlockText].filter(Boolean).join(". ")}</p>
            )}
            {failed && <p className="race-tired">This result couldn't be saved on this device.</p>}
            {feedThem}
            <div className="race-after">
              <button className="race-go" disabled={tired} onClick={start}>
                <span className="race-loud">Race again</span>
              </button>
              <div className="race-two">
                <button className="race-plain" onClick={() => { leave(); if (justOpened) selectTrack(justOpened); }}>
                  {justOpened ? `See ${COURSE[justOpened].name}` : "Change race"}
                </button>
                <Link className="race-plain" to="/start">
                  My Guys
                </Link>
              </div>
            </div>
            <PlayMore />
          </section>
        </>
      )}

      <RaceSheet ref={garage} title="Your kart">
        <h3>Paint</h3>
        <div className="race-paints" role="group" aria-label="Paint">
          {paints.map((p, i) => {
            const more = p.unlock - runs;
            return (
              <button
                key={p.name}
                disabled={more > 0}
                aria-pressed={paintIndex === i}
                aria-label={p.name + (more > 0 ? `. ${more} more ${more === 1 ? "race" : "races"}` : "")}
                style={{ "--paint": p.hex } as CSSProperties}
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
                <i />
                <small>{more > 0 ? `${more} more ${more === 1 ? "race" : "races"}` : p.name}</small>
              </button>
            );
          })}
        </div>
        <h3>How hard</h3>
        <div className="race-levels" role="group" aria-label="How hard">
          {cups.map((c, i) => {
            const more = c.unlock - runs,
              done = book?.cups?.[cupSlot(track, i)];
            return (
              <button key={c.name} aria-pressed={cup === i} disabled={more > 0} onClick={() => { setCup(i); save(LEVEL, String(i)); }}>
                <b>{["Easy", "Medium", "Hard"][i]}</b>
                <small>{more > 0 ? `${more} more ${more === 1 ? "race" : "races"}` : done ? ordinal[done.place] : `Win ${shareOf(placePrize(1, i), left ? 1 : LATER)} Stars`}</small>
              </button>
            );
          })}
        </div>
        <label className="race-switch">
          <span>Race your own ghost</span>
          <input type="checkbox" role="switch" checked={ghost} onChange={(e) => setGhost(e.target.checked)} />
        </label>
        <div className="race-extras">
          {soundButton}
          {itemsButton}
        </div>
      </RaceSheet>
      <RaceSheet ref={guide} title="What's in the boxes">
        <ItemGuide track={track} />
      </RaceSheet>
    </main>
  );
}
const StarShape = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m12 2.500 2.900 6 6.600.900-4.800 4.600 1.200 6.500-5.900-3.200-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.900Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);
