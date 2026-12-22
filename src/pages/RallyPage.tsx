import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Portrait, PortraitCanvas } from "../components/three/RunPortraits";
import { Link } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { roster } from "../game/run/roster";
import { award, clock, laps, newRace, step, type RecordBook } from "../game/rally/race";
import { length, road } from "../game/rally/course";
import { Circuit } from "../components/rally/Circuit";
import "./rally.css";

type Mode = "menu" | "count" | "driving" | "paused" | "results";
const ordinal = ["", "1st", "2nd", "3rd", "4th", "5th"];
const medal = ["", "Gold", "Silver", "Bronze"];
const path = Array.from({ length: 150 }, (_, i) => road((i / 150) * length))
  .map((p) => -p.x + "," + -p.z)
  .join(" ");
function read(key: string): RecordBook | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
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
    () => team.find((f) => f.tokenId === favorite) ?? team[0] ?? roster.find((f) => f.tokenId === 1214)!,
  );
  const ids = [
    driver.tokenId,
    ...[1083, 121, 1077, 1045, 1029].filter((i) => i !== driver.tokenId).slice(0, 4),
  ];
  const name = displayFiniName(driver);
  const recordKey = (id: number) => "fini.rally.v1." + owner + "." + id;
  const key = recordKey(driver.tokenId);
  const [book, setBook] = useState(() => read(key));
  const [record, newBest] = useState(false),
    [failed, saveFailed] = useState(false);
  const [race] = useState(newRace);
  const [mode, setMode] = useState<Mode>("menu");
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
  }
  function start() {
    if (sound) unlock();
    Object.assign(race, newRace());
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
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (mode === "paused") resume();
        else if (mode === "count" || mode === "driving") pause();
      }
      if (mode !== "driving" && mode !== "count") return;
      if (
        [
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
    const release = () => keys.current.delete(key);
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        keys.current.add(key);
        if (key === "drop") drop.current = true;
      },
      onPointerUp: release,
      onLostPointerCapture: release,
      onPointerCancel: release,
    };
  }
  function advance(dt: number) {
    if (mode === "count") {
      timer.current = Math.max(0, timer.current - Math.min(dt, 0.16));
      const now = Math.ceil(timer.current);
      if (now !== count) {
        showCount(now);
        ping(now ? 430 : 880, 0.35);
      }
      if (!now) setMode("driving");
      return;
    }
    if (mode !== "driving" || race.finished) return;
    const pressed = (...codes: string[]) => codes.some((code) => keys.current.has(code));
    const steer = Number(pressed("ArrowRight", "KeyD", "right")) - Number(pressed("ArrowLeft", "KeyA", "left"));
    const drift = pressed("Space", "ShiftLeft", "ShiftRight", "drift");
    const event = race.event;
    pending.current += Math.min(0.2, dt);
    while (pending.current >= 1 / 90 && !race.finished) {
      step(race, { drift, steer, drop: drop.current }, 1 / 90);
      pending.current -= 1 / 90;
      drop.current = false;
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
      const result = award(book, race);
      newBest(!book || result.best < book.best);
      setBook(result);
      try {
        localStorage.setItem(key, JSON.stringify(result));
        saveFailed(false);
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
  return (
    <main className={"rally " + (racing ? "on-road" : "in-garage")} onContextMenu={(e) => e.preventDefault()}>
      <Canvas dpr={[1, 1.5]} gl={{ antialias: true, alpha: false }} camera={{ fov: 56, near: 0.06, far: 350 }}>
        <Circuit race={race} preview={!racing} ids={ids} advance={advance} mirror={mirror} />
      </Canvas>
      {!racing && (
        <>
          <div className="race-shade" />
          {team.length > 0 && <PortraitCanvas />}
          <Link className="race-btn exit" to="/start">
            ‹ My Guys
          </Link>
          <section className="race-title">
            <div className="race-label">
              <i /> ACORNWOOD CIRCUIT
            </div>
            <h1>
              Fini
              <br />
              <span>Rally</span>
            </h1>
            <p>{team.length ? "Choose your driver" : "Guest driver · " + name}</p>
            {team.length > 0 && (
              <div className="rally-drivers" role="group" aria-label="Choose your driver">
                {team.map((f) => (
                  <button
                    key={f.tokenId}
                    aria-pressed={driver.tokenId === f.tokenId}
                    onClick={() => {
                      choose(f);
                      setBook(read(recordKey(f.tokenId)));
                    }}
                  >
                    <span>
                      <Portrait f={f} />
                    </span>
                    {favorite === f.tokenId && <i aria-label="Best Bud">♥</i>}
                    <b>{displayFiniName(f)}</b>
                  </button>
                ))}
              </div>
            )}
            {book && (
              <div className="race-record">
                {medal[book.place] ?? ordinal[book.place]} · Best {clock(book.best)} · {book.wins} wins
              </div>
            )}
            <button className="race-btn race-start" onClick={start}>
              Start race <span>➜</span>
            </button>
            <small>{laps} laps　•　5 racers　•　Free entry</small>
          </section>
          <div className="race-guide">
            <span>
              <b>← →</b> Steer
            </span>
            <span>
              <b>Space</b> Hold to drift, release to boost
            </span>
            <span>
              <b>E</b> Drop a pod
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
                  const p = road(c.distance);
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
          </aside>
          {mode === "count" ? (
            <div className="race-count" key={count}>
              {count}
              <small>Auto-drive · Collect stars and purple pods</small>
            </div>
          ) : race.elapsed < 0.8 ? (
            <div className="race-count">GO!</div>
          ) : race.notice > 0 ? (
            <div className="race-notice" key={race.event}>
              {race.message}
            </div>
          ) : null}
          {race.boost > 0 && <div className="race-speedlines" />}
          <div className="race-gauge">
            <span>
              {[0, 1, 2].map((i) => (
                <i key={i} className={i < race.chain ? "gold" : ""}>
                  ★
                </i>
              ))}
              　{Math.round(car.speed * 3.6)} km/h
            </span>
            <div>
              <i
                style={{
                  width:
                    100 *
                      (race.boost ? Math.min(1, race.boost / 1.65) : race.drifting ? race.charge : race.draft) +
                    "%",
                }}
              />
            </div>
            <small>
              {race.boost
                ? "TURBO"
                : Math.abs(car.lane) > 5.7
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
          <div className="race-actions">
            <button className={"race-btn race-item " + (car.held ?? "")} disabled={!car.held} {...bind("drop")}>
              {car.held ? car.held + " ↓" : "Pod"}
              <small>E</small>
            </button>
            <button className="race-btn race-drift" {...bind("drift")}>
              Drift<small>Space</small>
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
      {(mode === "paused" || mode === "results") && (
        <div className="race-cover">
          <section>
            <div className="race-label">
              <i /> ACORNWOOD CIRCUIT
            </div>
            {mode === "paused" ? (
              <>
                <h2>Pit stop</h2>
                <p>
                  Steer with ← → or A / D. Hold Space through a bend, then release for turbo. Collect three
                  stars or follow closely behind a rival to earn turbo. Watch for traps!
                </p>
                <p>
                  Drive through a purple pod. Press E to drop Honey that slows a racer or a Puff that bounces
                  them sideways.
                </p>
                <button className="race-btn race-start" onClick={resume}>
                  Resume
                </button>
              </>
            ) : (
              <>
                <h2>{medal[race.place] ? medal[race.place] + " medal!" : ordinal[race.place] + " place"}</h2>
                <p>
                  {name} · {ordinal[race.place]} of 5 · {race.coins} ★
                </p>
                <b>
                  {clock(race.elapsed)} {record ? "· New best!" : book && "· Best " + clock(book.best)}
                </b>
                {failed && <p>Storage unavailable. This result is only saved for this visit.</p>}
                <button className="race-btn race-start" onClick={start}>
                  Race again ➜
                </button>
              </>
            )}
            <button
              className="race-btn"
              onClick={() => {
                clear();
                Object.assign(race, newRace());
                setMode("menu");
              }}
            >
              Back to grid
            </button>
            <Link to="/start">My Guys</Link>
          </section>
        </div>
      )}
    </main>
  );
}
