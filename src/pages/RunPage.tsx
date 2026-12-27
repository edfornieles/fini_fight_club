import { battleView, labelPosition } from "../components/three/runLayout";
import { MeadowSound } from "../components/MeadowSound";
import { lazy, Suspense, useEffect, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import {
  ACTIVE_SLOTS,
  RESERVE_SLOT,
  newRun,
  step,
  guardTarget,
  careerLevel,
  plans,
  type Plan,
  level,
  tierAt,
  canMerge,
  type Action,
  type Run,
  type Fini,
} from "../game/run";
import type { Frame, Hit } from "../game/run/battle";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { Portrait, PortraitCanvas } from "../components/three/RunPortraits";
import { ROLE_META, roleDamageMultiplier } from "../game/familyRoles";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { useAccount } from "../state/accountStore";
import "./run.css";

const Arena = lazy(() => import("../components/three/FightClubArena3D"));
const key = "fini.run.v2";
function fresh(previous?: Run) {
  return newRun(Math.floor(Math.random() * 2147483647), previous, useAccount.getState().starters);
}
function restore() {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const run = JSON.parse(saved) as Run;
      const mine = useAccount.getState().starters;
      // Drop saves from the older 6-slot layout or a different starter trio.
      const shapeOk = Array.isArray(run.slots) && run.slots.length === ACTIVE_SLOTS + 1;
      if (shapeOk && (!mine || mine.every((id) => run.slots.some((f) => f?.owned && f.tokenId === id)))) return run;
    }
  } catch {
    /* Storage can be disabled. */
  }
  return fresh();
}
function Card({
  f,
  shop = false,
  xp = 0,
  guard = false,
}: {
  f: Fini;
  shop?: boolean;
  xp?: number;
  guard?: boolean;
}) {
  const l = level(f);
  return (
    <>
      <div className="art">
        <Portrait f={f} />
        <span>{shop ? "T" + f.tier : (f.owned ? "★ " + careerLevel(xp) + " · " : "") + "M" + l}</span>
        <b>
          {guard ? "🛡" : f.shield ? "🌰" : ""}
          {f.honey ? "🍯" : ""}
        </b>
      </div>
      <strong>{f.name}</strong>
      <small>
        {ROLE_META[f.role].icon} {f.clan}
      </small>
      <div className="stats">
        <b>
          ⚔ {f.atk + f.boost}
          {f.boost ? "⁺" : ""}
        </b>
        <b>♥ {f.hp}</b>
      </div>
      <small className="card-skill">{f.ability}</small>
      {!shop && (
        <progress
          aria-label="Merge progress"
          max={l === 1 ? 2 : 3}
          value={l === 1 ? f.merges : f.merges - 2}
        />
      )}
    </>
  );
}
type Pick = { shop: boolean; i: number };

function Shop({ r, set }: { r: Run; set: (r: Run) => void }) {
  const [pick, select] = useState<Pick>();
  const [msg, say] = useState("");
  const [pending, confirm] = useState<number>();
  const offer = pick?.shop ? r.shop[pick.i] : null;
  const chosen = pick?.shop ? offer?.item : pick ? r.slots[pick.i] : null;
  const fini = chosen && "clan" in chosen ? chosen : null;
  const tier = tierAt(r.turn);
  function choose(p?: Pick) {
    select(p);
    confirm(undefined);
    say("");
  }
  function act(a: Action) {
    const next = step(r, a);
    if (next === r) {
      say(
        r.gold < 3 && a.type === "buy" && !offer?.free
          ? "Need 3 gold"
          : "Try an empty spot or a matching clan. Check for duplicate gear.",
      );
      return;
    }
    choose();
    if ("to" in a) {
      const f = next.slots[a.to];
      if (
        f &&
        next.shop.filter((o) => o?.free).length >
          r.shop.filter((o) => o?.free).length - Number(!!offer?.free && a.type === "buy")
      )
        say("🎉 " + f.name + " reached level " + level(f) + "! A free friend is in the shop.");
    }
    set(next);
  }
  function place(to: number, p = pick) {
    if (!p) return;
    if (p.shop) return act({ type: "buy", i: p.i, to });
    if (p.i === to) return choose();
    const from = r.slots[p.i],
      dest = r.slots[to];
    if (from && dest && canMerge(from, dest)) {
      select(p);
      confirm(to);
      say("");
      return;
    }
    act({ type: "swap", i: p.i, to });
  }
  function drag(p: Pick) {
    return {
      draggable: true,
      onDragStart: (e: DragEvent) => {
        choose(p);
        e.dataTransfer.setData("application/x-fini", String(p.i));
      },
    };
  }
  const empty = r.slots.indexOf(null);
  const enemy = r.plan === "flank" ? [...r.ghost].reverse() : r.ghost;
  const lead = r.slots.slice(0, ACTIVE_SLOTS).find((f) => !!f)!;
  const factor = roleDamageMultiplier(lead.role, enemy[0].role);
  const guarded = r.plan === "guard" ? guardTarget(r.slots) : null;
  const [inspect, look] = useState<Fini>();
  const opponents = (
    <section className="scout">
      <div>
        <h2>Rival scouts</h2>
        <small>Tap a rival to inspect</small>
      </div>
      <div className="rivals">
        {enemy.map((x, i) => (
          <button key={i} onClick={() => look(inspect === x ? undefined : x)}>
            <Portrait f={x} />
            <span>
              {ROLE_META[x.role].icon} {x.name}
              <small>
                ⚔ {x.atk}　♥ {x.hp}
                {x.shield ? " 🛡" : ""}
              </small>
            </span>
          </button>
        ))}
      </div>
      <div className="readout">
        {inspect ? (
          <>
            <b>
              {inspect.name} · {inspect.role}
            </b>
            <small>{inspect.ability}</small>
          </>
        ) : (
          <>
            <b>{factor > 1 ? "Strong lead ↗" : factor < 1 ? "Risky lead ↘" : "Even matchup"}</b>
            <small>
              {lead.name} vs {enemy[0].name} ·{" "}
              {factor === 1 ? "even" : factor > 1 ? "+30% attack" : "−30% attack"}
            </small>
          </>
        )}
      </div>
    </section>
  );
  return (
    <>
      {opponents}
      <div className="strategy">
        {(Object.keys(plans) as Plan[]).map((plan, i) => (
          <button
            key={plan}
            aria-pressed={plan === r.plan}
            onClick={() => {
              look(undefined);
              act({ type: "plan", plan });
            }}
          >
            <b>
              {["🛡", "⚔", "⤾"][i]} {plans[plan][0]}
            </b>{" "}
            <small>{plans[plan][1]}</small>
          </button>
        ))}
      </div>
      <div className="run-line">
        <h2>Your team</h2>
        <span>Front → Back</span>
        <button className="go" onClick={() => act({ type: "fight" })}>
          Battle →
        </button>
      </div>
      <div className="lineup">
        {r.slots.map((f, i) => {
          const match = f && fini && canMerge(fini, f) && (pick?.shop || pick?.i !== i);
          return (
            <button
              key={i}
              {...(f ? drag({ i, shop: false }) : {})}
              className={"tile " + (!f ? "blank " : "") + (i === RESERVE_SLOT ? "bench " : "") + (match ? "match " : "")}
              aria-pressed={!!pick && !pick.shop && pick.i === i}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.types.includes("application/x-fini")) place(i);
              }}
              onClick={() => (pick ? place(i) : f && choose({ i, shop: false }))}
            >
              {i === RESERVE_SLOT && <label>Reserve</label>}
              {f ? (
                <Card
                  f={{
                    ...f,

                    boost: f.boost + Number(i !== RESERVE_SLOT && r.plan === "rally"),
                  }}
                  guard={f === guarded}
                  xp={r.xp[f.tokenId]}
                />
              ) : (
                <>
                  <strong>＋</strong>
                  {i === RESERVE_SLOT ? "Sits out" : "Spot " + (i + 1)}
                </>
              )}
              {match && <label>Merge +1/+1</label>}
            </button>
          );
        })}
      </div>
      <div className="inspector" aria-live="polite">
        {msg && <b>{msg}</b>}
        {!msg && chosen && (
          <div>
            {fini ? (
              <>
                <b>
                  {CUTE_FAMILY[fini.family].emoji} {CUTE_FAMILY[fini.family].name} · {fini.role}
                </b>{" "}
                · {fini.ability}
                {fini.shield && " · 🌰 Acorn blocks one hit each battle"}
                {fini.honey && " · 🍯 Honey calls a 1/1 Bee on faint"}
                {!!fini.boost && " · 🍬 +" + fini.boost + " attack next fight"}
                {fini === guarded && " · 🛡 Guard blocks one hit"}
              </>
            ) : (
              "detail" in chosen && chosen.detail
            )}
            <small>
              {pick?.shop
                ? fini
                  ? "Pick a spot or a matching clan to merge."
                  : "Pick a Finiboo to feed."
                : fini?.owned
                  ? "★ Yours · " + ((r.xp[fini.tokenId] ?? 0) % 100) + "/100 XP · Tap a spot to swap."
                  : "Tap another spot to swap or merge."}
            </small>
          </div>
        )}
        {!msg && !chosen && (
          <span>
            ⚔ Attack · ♥ Health · Drag to swap · Match clans to merge · ★ Career level · M Merge level
          </span>
        )}
        {pending !== undefined && pick ? (
          <>
            <button onClick={() => act({ type: "merge", i: pick.i, to: pending })}>Merge</button>
            <button onClick={() => act({ type: "swap", i: pick.i, to: pending })}>Swap</button>
          </>
        ) : (
          pick &&
          fini &&
          (pick.shop
            ? empty >= 0 && (
                <button disabled={!offer?.free && r.gold < 3} onClick={() => place(empty)}>
                  {empty === RESERVE_SLOT ? "Reserve" : "Add"} · {offer?.free ? "Free" : "3g"}
                </button>
              )
            : !fini.owned && (
                <button onClick={() => act({ type: "sell", i: pick.i })}>Sell +{level(fini)}g</button>
              ))
        )}
        {(pick || msg) && (
          <button aria-label="Cancel" onClick={() => choose()}>
            ✕
          </button>
        )}
      </div>
      <div className="run-line">
        <h2>Forest market</h2>
        <span>Tier {tier}</span>
        <b className="gold">✦ {r.gold} gold</b>
        <button disabled={!r.gold} onClick={() => act({ type: "refresh" })}>
          ↻ Refresh · 1g
        </button>
      </div>
      <div className="shelves">
        {r.shop.map((o, i) => {
          if (!o)
            return (
              <div className="tile blank" key={i}>
                Sold
              </div>
            );
          const item = o.item;
          return (
            <div key={i} className={"stock " + (o.frozen ? "iced" : "")}>
              <button
                className="tile"
                {...drag({ shop: true, i })}
                aria-pressed={pick?.shop && pick.i === i}
                onClick={() => choose(pick?.shop && pick.i === i ? undefined : { shop: true, i })}
              >
                {"clan" in item ? (
                  <Card f={item} shop />
                ) : (
                  <>
                    <div className="snack">{item.icon}</div>
                    <strong>{item.name}</strong>
                    <small>{item.detail}</small>
                  </>
                )}
              </button>
              <div>
                <b>{o.free ? "Free!" : "3g"}</b>
                {!o.free && (
                  <button onClick={() => act({ type: "freeze", i })}>{o.frozen ? "Thaw" : "❄ Freeze"}</button>
                )}
              </div>
            </div>
          );
        })}
        {r.preview && (
          <div className="tile teaser">
            <div className="art">
              <Portrait f={r.preview} />
            </div>
            <strong>🔒 {r.preview.name}</strong>
            <small>
              Tier {tier + 1}
              <br />
              Unlocks {r.turn % 2 ? "on turn " + (2 * tier + 1) : "next turn"}
            </small>
          </div>
        )}
      </div>
      <p>
        Gold resets each turn. Freeze to save a pick.{" "}
        {r.streak > 0 ? "Comeback bonus +" + r.streak + " gold." : ""}
      </p>
      <details>
        <summary>How to play</summary>
        <p>
          Earn 10 trophies before you run out of hearts. Front Finiboos hit together. A loss costs one heart,
          then two from turn 5. Draws are free. Each loss in a row adds one gold next turn, up to three.
        </p>
        <p>
          Choose one plan per fight. Tanks beat strikers, strikers beat healers, healers beat tanks. A strong
          match gives +30% attack and a weak one −30%. Guard blocks a hit on the first unprotected friend.
          Shields do not stack.
        </p>
        <p>
          Your three starters keep their career levels on this device. Earn 20 XP per battle, including on the
          bench, plus 10 for an owned MVP. Every 100 XP earns a level. Titles change at levels 3, 5 and 10.
          Only merge levels and shop upgrades affect your run.
        </p>
        <p>
          ⚔ Attack · ♥ Health. Tap a card to read its ability. The bench skips the fight. Merge a wild Finiboo
          into a matching clan for +1/+1. At 2 and 5 merges you get a free friend from the next tier, up to
          tier 6. Sell wild friends for one gold per level.
        </p>
      </details>
    </>
  );
}

function FighterLabel({
  fighter: f,
  side,
  rank,
  zoom,
}: {
  fighter: Frame["you"][number];
  side: "you" | "them";
  rank: number;
  zoom: number;
}) {
  return (
    <div
      className={"fighter-label " + side + (rank === 0 ? " active" : "")}
      style={labelPosition(side, rank, zoom)}
    >
      <div>
        <b>{f.name}</b>
        <span>⚔ {f.atk}</span>
        {f.shield && "🛡"}
        {f.honey && "🍯"}
      </div>
      <div
        className="hp-track"
        role="meter"
        aria-label={f.name + " health"}
        aria-valuenow={f.hp}
        aria-valuemin={0}
        aria-valuemax={f.max}
      >
        <div style={{ width: (100 * f.hp) / f.max + "%" }} />
        <span>
          ♥ {f.hp}/{f.max}
        </span>
      </div>
    </div>
  );
}

function HitLine({ hit, side }: { hit: Hit; side: string }) {
  const power = Math.round(hit.attack * hit.multiplier);
  return (
    <div>
      <b>
        {side} {hit.target} vs {hit.attacker}
      </b>
      <small>
        {hit.multiplier === 1
          ? hit.attacker + " hit for " + power
          : hit.attackerRole +
            " vs " +
            hit.targetRole +
            " · " +
            hit.attack +
            (hit.multiplier > 1 ? " +30%" : " −30%") +
            " = " +
            power}
      </small>
      {hit.blockedBy ? (
        <strong>
          🛡 {hit.blockedBy} blocked {power}
        </strong>
      ) : (
        <strong>
          −{hit.damage} HP · {hit.before} → {hit.after}
          {!hit.after ? " · Resting" : ""}
        </strong>
      )}
    </div>
  );
}

function Battle({ r, next }: { r: Run; next: () => void }) {
  const b = r.battle!;
  const last = b.frames.length - 1;
  const [index, show] = useState(0);
  const [replay, repeat] = useState(false);
  const [paused, pause] = useState(false);
  const [swing, wind] = useState(false);
  const done = index === last && !replay;
  const f = b.frames[index];
  const pair = b.frames[index + 1]?.front;
  const you = f.you.filter((x) => x.hp > 0),
    them = f.them.filter((x) => x.hp > 0);
  const ring = useRef<HTMLDivElement>(null);
  const [{ zoom, duel }, setView] = useState(() => battleView(window.innerWidth, window.innerHeight));
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setView(battleView(contentRect.width, contentRect.height)),
    );
    observer.observe(ring.current!);
    return () => observer.disconnect();
  }, []);
  const stage = [you, them].map((line) => line.slice(0, duel ? 1 : 2));
  const incoming = [...(f.hits ?? [])].reverse();
  const block = incoming.find((h) => h.blockedBy);
  const spotlight = block ? block.blockedBy + " protected " + block.target : f.notes[0];
  const mvp = b.frames[0].you[b.mvpIndex];
  const slow = replay || index === last - 1;
  const lastClash = b.frames[last].front[0];
  function seek(to: number) {
    pause(to !== last);
    repeat(false);
    wind(false);
    show(to);
  }
  useEffect(() => {
    if (done || paused) return;
    const delay = replay
      ? 2600
      : index === 0
        ? 3500
        : index === 1
          ? 2600
          : Math.min(2850, Math.max(1250, 24500 / (last - 1)));
    const windup = setTimeout(() => wind(true), delay - (replay || index === last - 1 ? 850 : 400));
    const advance = setTimeout(() => {
      wind(false);
      if (replay && index === b.best) {
        repeat(false);
        show(last);
      } else show(index + 1);
    }, delay);
    return () => {
      clearTimeout(windup);
      clearTimeout(advance);
    };
  }, [index, done, last, replay, b.best, paused]);
  const clash = swing && pair?.length && (!replay || index !== b.best);
  const loss = b.outcome === "them";
  const end = loss ? r.lives <= (r.turn >= 5 ? 2 : 1) : b.outcome === "you" && r.trophies === 9;
  const recap = (
    <section className="recap" aria-live="polite">
      {f.hits?.length ? (
        <div className="trades">
          {incoming.map((hit, i) => (
            <HitLine key={i} hit={hit} side={i ? "Rival" : "Your"} />
          ))}
        </div>
      ) : !index ? (
        <b>
          {plans[r.plan][0]} · {plans[r.plan][1]} · Both leads hit together
        </b>
      ) : (
        !f.notes.length && <b>{index === 1 ? "Ready for the first exchange" : "Clash " + (index - 1)}</b>
      )}
      {f.notes.length > 0 && (
        <div className="triggers">
          {f.notes.map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
      )}
    </section>
  );
  return (
    <>
      <div ref={ring} className="ring">
        <div className="sides">
          <b>You · {you.length} left</b>
          <b>Rival · {them.length} left</b>
        </div>
        <div className="spotlight" key={index}>
          <h2>
            {done
              ? loss
                ? b.remaining <= 4
                  ? "So close!"
                  : "Rivals win"
                : b.outcome === "draw"
                  ? "A draw!"
                  : "Victory!"
              : replay
                ? "MVP replay"
                : index === 1
                  ? "Opening moves"
                  : index
                    ? "Clash " + (index - 1)
                    : "Meet your team"}
          </h2>
          {!done &&
            (replay
              ? b.mvp + "’s best hit"
              : spotlight || (!index ? plans[r.plan][0] : you[0]?.name + " vs " + them[0]?.name))}
        </div>
        {stage.map((line, s) =>
          line.map((fighter, rank) => (
            <FighterLabel
              key={s + "-" + fighter.i}
              fighter={fighter}
              side={s ? "them" : "you"}
              rank={rank}
              zoom={zoom}
            />
          )),
        )}
        <ArenaErrorBoundary fallback={<div>Follow the health bars and hit summary.</div>}>
          <Suspense fallback={null}>
            <Arena
              run
              team={stage[0]}
              opponent={stage[1]}
              teamHp={stage[0].map((x) => x.hp)}
              oppHp={stage[1].map((x) => x.hp)}
              impact={Math.max(0, index - 1)}
              slow={slow && swing}
              attacker={clash ? { side: "you", idx: 0 } : null}
              defender={clash ? { side: "them", idx: 0 } : null}
              outcome={done ? b.outcome : null}
            />
          </Suspense>
        </ArenaErrorBoundary>
        {incoming.map((hit, i) => (
          <div
            key={index + "-" + i}
            aria-hidden="true"
            style={{ left: labelPosition(i ? "them" : "you", 0, zoom).left }}
            className={"hit-number " + (i ? "right" : "left")}
          >
            {hit.blockedBy ? "Blocked" : (hit.after === 0 ? hit.target + " " : "") + "−" + hit.damage + " ♥"}
          </div>
        ))}
      </div>
      <div className={"battle-dock" + (done ? " settled" : "")}>
        {!done && (
          <>
            {" "}
            {recap}
            <div className="transport">
              <progress aria-label="Battle progress" max={last} value={index} />
              <div className="playback">
                <button disabled={!index} onClick={() => seek(index - 1)} aria-label="Previous exchange">
                  ‹ Back
                </button>

                <button
                  onClick={() => {
                    wind(false);
                    pause(!paused);
                  }}
                >
                  {paused ? "Play" : "Pause"}
                </button>
                <button onClick={() => seek(index + 1)}>Step ›</button>
                <button onClick={() => seek(last)}>Skip »</button>
              </div>
            </div>
          </>
        )}
        {done && (
          <div className="experience">
            {r.slots.map((x) => {
              if (!x?.owned) return null;
              const xp = r.xp[x.tokenId],
                gain = mvp.owned && mvp.tokenId === x.tokenId ? 30 : 20;
              const lv = careerLevel(xp);
              return (
                <div key={x.tokenId}>
                  <b>
                    {x.name} · Lv {lv}
                  </b>{" "}
                  +{gain} XP
                  <progress value={xp % 100} max={100} />
                  <small>
                    {lv > careerLevel(xp - gain) ? "✨ Level up! " : ""}
                    {lv >= 10
                      ? "Grove legend"
                      : lv >= 5
                        ? "Forest guardian"
                        : lv >= 3
                          ? "Trailblazer"
                          : "Sprout"}{" "}
                    · {100 - (xp % 100)} XP to go
                  </small>
                </div>
              );
            })}
          </div>
        )}
        {done ? (
          <div className="inspector">
            <div>
              <b>
                ⭐ MVP {b.mvp} · {b.damage} damage
              </b>
              <br />
              {loss
                ? (lastClash === undefined
                    ? ""
                    : b.frames[last - 1].you[lastClash].name + " fought last · ") +
                  "Rivals had " +
                  b.remaining +
                  " HP left · −" +
                  Math.min(r.lives, r.turn >= 5 ? 2 : 1) +
                  " ♥"
                : b.outcome === "you"
                  ? "+1 trophy"
                  : "All hearts saved"}
            </div>
            <button onClick={() => seek(index - 1)} aria-label="Previous exchange">
              ‹ Back
            </button>
            <button
              onClick={() => {
                pause(false);
                repeat(true);
                show(b.best - 1);
              }}
            >
              ↺ Best hit
            </button>
            <button className="go" onClick={next}>
              {end ? "Finish run" : "Next turn"} →
            </button>
          </div>
        ) : null}
        {done && (
          <details>
            <summary>Last exchange</summary>
            {recap}
          </details>
        )}
      </div>
    </>
  );
}

function FullscreenButton() {
  const button = useRef<HTMLButtonElement>(null);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const host = button.current?.closest("main");
    const sync = () => setFull(document.fullscreenElement === host);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (host && document.fullscreenElement === host) void document.exitFullscreen().catch(() => {});
    };
  }, []);
  if (!document.fullscreenEnabled || failed) return null;
  const label = full ? "Exit fullscreen" : "Enter fullscreen";
  return (
    <button
      ref={button}
      title={label}
      aria-label={label}
      onClick={async (e) => {
        try {
          if (full) await document.exitFullscreen();
          else await e.currentTarget.closest("main")!.requestFullscreen();
        } catch {
          setFailed(true);
        }
      }}
    >
      {full ? "↙" : "⛶"}
    </button>
  );
}

export function RunPage() {
  const [r, set] = useState(restore);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [r.phase]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(r));
    } catch {
      /* Continue in memory. */
    }
  }, [r]);
  return (
    <main className={r.phase === "battle" ? "run in-fight" : "run"}>
      {r.phase !== "battle" && <PortraitCanvas />}
      <header>
        {r.phase !== "battle" && (
          <>
            <Link to="/">‹ Home</Link>
            <h1>Finiboo Fight Club</h1>
          </>
        )}
        <MeadowSound />
        <b>Turn {r.turn}</b>
        <b className="hearts">♥ {r.lives}/5</b>
        <b>🏆 {r.trophies}/10</b>
        {r.phase === "battle" && <FullscreenButton />}
      </header>
      {r.phase === "shop" ? (
        <Shop r={r} set={set} />
      ) : r.phase === "battle" ? (
        <Battle r={r} next={() => set(step(r, { type: "continue" }))} />
      ) : (
        <div className="finish">
          <h2>{r.phase === "won" ? "🏆 Champions!" : "Great effort!"}</h2>
          <p>
            {r.trophies} trophies in {r.turn} turns
          </p>
          {r.slots.map((x, i) => x?.owned && <Portrait key={i} f={x} dance />)}
          <p>Final MVP · {r.battle?.mvp}</p>
          <button className="go" onClick={() => set(fresh(r))}>
            Play again
          </button>
        </div>
      )}
    </main>
  );
}
