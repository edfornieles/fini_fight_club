import {cups,paints,prizes,settle,type Trace} from "../game/rally/career";
import { StarsChip } from "../components/StarsChip";
import {createScore} from "../game/rally/score";
import {altitude} from "../components/rally/Kart";
import { readRecord, recordKey } from "../game/rally/records";
import { ItemIcon } from "../components/rally/ItemIcon";
import { items, nextItem, type Item } from "../game/rally/items";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Portrait, PortraitCanvas } from "../components/three/RunPortraits";
import { Link } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { PACK_COST_STARS,useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { roster } from "../game/run/roster";
import { launch, clock, laps, newRace, step } from "../game/rally/race";
import { length, road } from "../game/rally/course";
import { Circuit } from "../components/rally/Circuit";
import "./rally.css";

type Mode = "menu" | "count" | "driving" | "paused" | "results";
const ordinal = ["", "1st", "2nd", "3rd", "4th", "5th"];
const medal = ["", "Gold", "Silver", "Bronze"];
const path = Array.from({ length: 150 }, (_, i) => road((i / 150) * length))
  .map((p) => -p.x + "," + -p.z)
  .join(" ");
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
  const key = recordKey(owner, driver.tokenId);
  const [book, setBook] = useState(() => readRecord(key));
  const [record, newBest] = useState(false),
    [failed, saveFailed] = useState(false);
  const [race] = useState(newRace);
  const [cup,setCup]=useState(0),[paint,setPaint]=useState(book?.paint??0),[ghost,setGhost]=useState(true);
  const [reward,setReward]=useState(0);
  const [unlockText,setUnlockText]=useState("");
  const balance=useAccount(s=>s.stars);
  const garage=useRef<HTMLDialogElement>(null);
  const trace=useRef<Trace>([]),replay=useRef<Trace>([]);
  const score=useRef<ReturnType<typeof createScore>|null>(null);
  const runs=book?.races??0,prior=book?.cups?.[cup];
  const paintIndex=paints[paint]?.unlock<=runs?paint:0;
  const activeCup=cups[cup];
  function pickDriver(f:typeof driver){
   const next=readRecord(recordKey(owner,f.tokenId));
   choose(f);setBook(next);setPaint(next?.paint??0);
   if((next?.races??0)<activeCup.unlock)setCup(0)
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
    score.current??=createScore(audio.current);void audio.current.resume();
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
    replay.current=ghost?prior?.trace??[]:[];
    trace.current=[[0,0,0,0]];
    Object.assign(race,newRace(ghost&&prior?prior.seed:Math.floor(Math.random()*4294967296),cup));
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
      score.current?.stop();score.current=null;void audio.current?.close();audio.current=null;
    },
    [],
  );
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (guide.current?.open||garage.current?.open) return;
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
    score.current?.update(race,driver.tokenId,sound&&(mode==="count"||mode==="driving"));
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
      const sample=trace.current;
      if(race.finished||race.cars[0].distance-sample[sample.length-1][1]>=2.5){
       const kart=race.cars[0];
       sample.push([race.elapsed,kart.distance,kart.lane,altitude(kart)].map(n=>Math.round(n*1000)/1000))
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
      const {book:result,amount,firstPodium}=settle(book,race,trace.current,paintIndex);
      const account=useAccount.getState();
      const earned=account.id===owner&&account.starters?.includes(driver.tokenId)?amount:0;
      if(earned)account.addStars(earned);
      setReward(earned);
      setUnlockText([firstPodium?"First podium"+(earned?" · 25 bonus included":""):"",...cups.filter(c=>c.unlock===result.races).map(c=>c.name+" Cup unlocked"),...paints.filter(c=>c.unlock===result.races).map(c=>c.name+" paint unlocked")].filter(Boolean).join(" · "));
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
  const held = nextItem(car);
  return (
    <main className={"rally " + (racing ? "on-road" : "in-garage")} onContextMenu={(e) => e.preventDefault()}>
      <Canvas dpr={[1, 1.5]} gl={{ antialias: true, alpha: false }} camera={{ fov: 56, near: 0.06, far: 350 }}>
        <Circuit paint={paints[paintIndex].hex} trace={replay.current} race={race} preview={!racing} ids={ids} advance={advance} mirror={mirror} />
      </Canvas>
      {!racing && (
        <>
          <div className="race-shade" />
          {team.length > 0 && <PortraitCanvas />}
          <Link className="race-btn exit" to="/start">
            ‹ My Guys
          </Link>
          <div className="race-stars"><StarsChip tone="game" /></div>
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
                      pickDriver(f);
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
            <small>{laps} laps · {prior&&ghost?"Personal ghost on":"Free entry"} · No energy cost</small>
          </section>
          <button className="race-btn cup-select" onClick={()=>garage.current?.showModal()}>{activeCup.name} Cup · Garage ›</button>
          <button className="race-btn rally-book" onClick={() => guide.current?.showModal()}>
            Items
          </button>
          <div className="race-guide">
            <span>
              <b>↑</b> Gas　<b>← →</b> Steer
            </span>
            <span>
              <b>Space</b> Hold to drift, release to boost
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
                  width:
                    100 *
                      (race.boost ? Math.min(1, race.boost / 1.65) : race.drifting ? race.charge : race.draft) +
                    "%",
                }}
              />
            </div>
            <small>
              {mode === "count"
                ? "HOLD GAS ON 2"
                : race.stall
                  ? "SPUTTER"
                  : car.pilot
                    ? "KITE"
                    : race.boost
                      ? "TURBO"
                      : !race.throttle
                        ? "HOLD ↑ OR GAS"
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
          {car.mist > 0 && <div className="rally-mist" />}
          {race.shots.some((s) => s.target === 0) && <div className="incoming">Incoming! Jump or shield</div>}
          <div className="race-actions">
            <button
              aria-label={held ? items[held][1] : "Empty item slot"}
              style={held ? { background: items[held][3] } : {}}
              className={"race-btn race-item " + (car.held ?? "")}
              disabled={!car.held}
              {...bind("drop")}
            >
              {held ? (
                <>
                  <ItemIcon kind={held} />
                  <strong>{held}</strong>
                  <em>
                    {items[held][0]}
                    {car.window ? " " + Math.ceil(car.window) + "s" : car.uses > 1 ? " ×" + car.uses : ""}
                  </em>
                </>
              ) : (
                "Pod"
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
      {(mode === "paused" || mode === "results") && (
        <div className="race-cover">
          <section>
            <div className="race-label">
              <i /> ACORNWOOD CIRCUIT
            </div>
            {mode === "paused" ? (
              <>
                <h2>Pit stop</h2>
                <button className="race-btn" onClick={()=>{if(!sound)unlock();enable(!sound)}}>Sound {sound?"on":"off"}</button>
                <p>
                  Hold ↑ or W for gas. On touch, slide up from Gas to drift and slide back to boost. Steer with
                  ← → or A / D. Hold Space through a bend, then release for turbo. Collect three stars or follow
                  closely behind a rival to earn turbo. Watch for traps!
                </p>
                <p>
                  Hold Gas as 2 appears for a fast start. Collect a pod and tap it or press E to use your item.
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
                  {name} · {ordinal[race.place]} of 5 · {car.coins} track {car.coins === 1 ? "pickup" : "pickups"}
                </p>
                <b>
                  {clock(race.elapsed)} {record ? "· New best!" : book && "· Best " + clock(book.best)}
                </b>
                <div className="rally-winnings">
                 {reward?<><strong>+{reward} Stars · {balance} saved</strong>
                 <progress max={PACK_COST_STARS} value={Math.min(balance,PACK_COST_STARS)} />
                 <Link to="/trade">{balance>=PACK_COST_STARS?"Visit card packs":(PACK_COST_STARS-balance)+" more Stars for a pack"} →</Link></>:<Link to="/start">Choose your own team to earn Stars →</Link>}
                 {unlockText&&<p>{unlockText}</p>}
                 {replay.current.length>0&&<p>{race.elapsed<replay.current[replay.current.length-1][0]?"Beat your ghost!":"Ghost time "+clock(replay.current[replay.current.length-1][0])}</p>}
                </div>
                <details className="race-tally">
                  <summary>Pickups at your finish</summary>
                  <table>
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th>Stars</th>
                        <th>Pods</th>
                      </tr>
                    </thead>
                    <tbody>
                      {race.cars.map((kart, i) => (
                        <tr key={ids[i]}>
                          <th scope="row">{i ? roster.find((f) => f.tokenId === ids[i])?.name : "You"}</th>
                          <td>{kart.coins}</td>
                          <td>{kart.pods}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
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
                Object.assign(race, newRace(Math.floor(Math.random() * 4294967296)));
                setMode("menu");
              }}
            >
              Back to grid
            </button>
            <Link to="/leaderboard#rally">Race leaderboard →</Link>
            <Link to="/start">My Guys</Link>
          </section>
        </div>
      )}
      <dialog ref={garage} className="rally-guide garage-menu">
        <header><b>{name} · Garage</b><button className="race-btn" onClick={()=>garage.current?.close()}>Done</button></header>
        <h3>Acornwood cups</h3>
        <p>Every finish counts. Unlock faster rivals with this driver.</p>
        {cups.map((c,i)=><button key={c.name} aria-pressed={cup===i} disabled={runs<c.unlock} onClick={()=>setCup(i)}>{c.name} · {runs<c.unlock? (c.unlock-runs)+" finishes to unlock":(book?.cups?.[i]?ordinal[book.cups[i].place]+" · "+clock(book.cups[i].time):["Easy","Sport","Expert"][i])}</button>)}
        <label><input type="checkbox" checked={ghost} onChange={e=>setGhost(e.target.checked)}/> Race my best ghost in this cup</label>
        <h3>Kart colours</h3>
        {paints.map((p,i)=><button key={p.name} disabled={runs<p.unlock} aria-pressed={paintIndex===i} onClick={()=>setPaint(i)}><i style={{background:p.hex}}/>{p.name}{runs<p.unlock?" · "+(p.unlock-runs)+" more":""}</button>)}
        <h3>Finish rewards</h3>
        <p>{prizes.map((v,i)=>ordinal[i+1]+" +"+v).join(" · ")} Stars</p>
        <p>Earn 25 extra Stars on your first podium with each driver in each cup. A three-card pack costs {PACK_COST_STARS} Stars. Track stars fuel turbo.</p>
        {!team.length&&<Link to="/start">Guest practice · Choose a team to earn Stars →</Link>}
      </dialog>
      <dialog ref={guide} className="rally-guide">
        <header>
          <b>Field guide · {Object.keys(items).length} items</b>
          <button className="race-btn" onClick={() => guide.current?.close()}>
            Done
          </button>
        </header>
        <p>
          Collect a pod, then tap your item or press E. The further behind you fall, the more likely you are to
          find a comeback item.
        </p>
        {(Object.keys(items) as Item[]).map((k) => (
          <article key={k}>
            <ItemIcon kind={k} />
            <b style={{ background: items[k][3] }}>{k}</b>
            <span>{items[k][1]}</span>
          </article>
        ))}
      </dialog>
    </main>
  );
}
