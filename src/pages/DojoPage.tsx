import { GAMES_PAGE, INVITE } from "../components/versus/PlayMore";
import { isOnline } from "../lib/supabase";
import { remember } from "../state/diaryStore";
import { useEnergy } from "../state/energyStore";
import { drawSnacks } from "../game/energy";
import { bossFor } from "../game/dojo/bosses";
import { useDaily } from "../state/dailyStore";
import { useAwaken } from "../state/awakenStore";
import { roster } from "../game/run/roster";
import { awaken } from "../game/dojo";
import { BudSpeech } from "../components/BudSpeech";
import { useBestBud } from "../state/bestBud";
import { line, type Moment } from "../game/budTalk";
import { cupPrize } from "../game/dojo/cupPrize";
import { applyGear } from "../game/gear";
import { ItemIcon } from "../components/ItemIcon";
import { Basket } from "../components/battle/Basket";
import { chargeSound } from "../lib/packSound";
import { MeetBoss } from "../components/battle/MeetBoss";
import { Surprises } from "../components/battle/Surprises";
import { CupEnd } from "../components/battle/CupEnd";
import { PackBag } from "../components/battle/PackBag";
import { roundLight } from "../components/battle/stage";
import { currentPhase } from "../lib/daylight";
import { Back, CupLadder } from "../components/CupLadder";
import { cupFor, type Tier } from "../game/dojo/ladder";
import { useCupGhosts } from "../hooks/useCupGhosts";
import { useLeagueGroup } from "../hooks/useLeagueGroup";
import { DojoClub, type Practice } from "../components/DojoClub";
import { DAILY_STARS, dayOf, goOn, isOver, newGo } from "../game/dojo/daily";
import { teamUp, teamUpsIn } from "../game/dojo/teamups";
import { turningPoint } from "../game/dojo/turning";
import { DailyEnd } from "../components/battle/DailyEnd";
import { TeamUpBook, TeamUpButton } from "../components/battle/TeamUpBook";
import { shareFor, squadKey, starsForBattle } from "../state/dojoStore";
import { useLiveBattle } from "../hooks/useLiveBattle";
import type { LivePlay } from "../game/dojo/live";
import type { Port } from "../live/useTable";
import { LiveNote, liveTitle } from "../components/battle/LiveBits";
import { LiveScore } from "../components/versus/LiveScore";
/**
 * Cozy Dojo (`/run`) — full-screen 3D camp & battle arena.
 *
 * Getting ready and fighting happen in the same live 3D clearing, and few words lie over it.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  newDojoRun,
  resolveDojoBattle,
  stepDojo,
  TOTAL_ROUNDS,
  SNACKS,
  yours,
  type MoveId,
  isShaky,
  MEGA_FULL,
  MOVES,
  FAVES,
  SNACK_LIST,
  BAG_SIZE,
  MOST_OF_ONE,
  giveSnack,
  recapItems,
  type BigMove,
  type DojoFrame,
  type ItemUse,
  type DojoRun,
  type DojoUnit,
  type SnackId,
} from "../game/dojo";
import { ATTACKS, beatSeconds, chosenSpeed, FIRE_AT, isEaten, LAND_AT, MEGA_WIND, playbackSpeed, setPlaybackSpeed, setSlow, shotAt, windsUp } from "../game/dojo/beats";
import { familyColor, familyEmoji, familyLabel } from "../lib/familyTheme";
import { useDojoBeat } from "../hooks/useDojoBeat";
import { BEATS, FAMILIES, whyStrong } from "../game/dojo/matchups";
import { useAccount } from "../state/accountStore";
import { useFiniNames } from "../state/finiNamesStore";
import { useDojoCareer } from "../state/dojoStore";
import { heldCup, TROPHY_SNACKS } from "../game/dojo/league";
/** Holding a league cup makes room for one more snack in every cup; a bigger bag from a pack is used up on the next one. */
const bagRoom = () => {
  const { league, save } = useDojoCareer.getState();
  const head = league?.headStart ?? 0;
  if (head && league) save({ league: { ...league, headStart: 0 } });
  // Each pack card counts 2.
  return Math.min(SNACK_LIST.length * MOST_OF_ONE, BAG_SIZE + (heldCup(league) != null ? TROPHY_SNACKS : 0) + Math.ceil(head / 2));
};
import { useTeamStore } from "../state/teamStore";
import "../styles/finiboo.css";
import "./battle.css";

const DojoArena3D = lazy(() => import("../components/three/DojoArena3D"));

type Faces = Record<number, string>;

function Face({ unit, faces }: { unit: DojoUnit; faces: Faces }) {
  const url = faces[unit.tokenId];
  return (
    <span
      className={`duel-face${unit.hp <= 0 ? " is-out" : ""}`}
      style={{ background: `color-mix(in srgb, ${familyColor(unit.family)} 38%, #fffaf0)` }}
    >
      {url ? <img src={url} alt="" /> : familyEmoji(unit.family)}
    </span>
  );
}

/** Who is fighting: name, health, how close they are to a Mega, and who waits behind them. */
function DuelHud({
  side,
  units,
  start,
  lead,
  faces,
  spent,
  use,
}: {
  side: "you" | "them";
  units: DojoUnit[];
  start: DojoUnit[];
  lead: number;
  faces: Faces;
  spent: boolean;
  use?: ItemUse;
}) {
  const u = units[lead];
  const max = u.maxHp ?? Math.max(start[lead].hp, u.hp);
  const width = `${(u.hp / max) * 100}%`;
  const ready = u.sparks >= MEGA_FULL;
  const charge = { width: `${(u.sparks / MEGA_FULL) * 100}%` };
  return (
    // Alternating between two copies of the wobble restarts it on every hit.
    <section
      className={`duel is-${side} ${u.hp < max ? `hit-${u.hp % 2}` : ""}`}
      aria-label={`${u.name}: ${u.hp} of ${max} health, ${u.atk} attack`}
    >
      <b className="duel__name" key={`n${u.tokenId}`}>
        {u.name}
        {u.held && !spent && <ItemIcon id={u.held} />}
      </b>
      <div className={`duel__bar${u.hp <= max * 0.3 ? " is-low" : ""}`} key={u.tokenId}>
        <i className="is-lost" style={{ width }} />
        <i style={{ width }} />
        <span>{u.hp}</span>
      </div>
      <div
        className={`duel__mega${ready ? " is-ready" : ""}${u.sparks > 0 && isShaky(u) ? " is-shaky" : ""}`}
        key={`m${u.tokenId}`}
        role="img"
        aria-label={ready ? "Mega ready" : `Mega bar ${u.sparks}% full`}
      >
        <span>
          <i className="is-lost" style={charge} />
          <i style={charge} />
        </span>
        <b>Mega</b>
      </div>
      <div className="duel__team">
        {units.map((x, i) => i !== lead && <Face key={x.tokenId} unit={x} faces={faces} />)}
      </div>
      {use && (
        <div className={`duel__use${use.worked ? "" : " is-dud"}`} key={use.item + use.text}>
          {use.item === "rule" ? "✦" : <ItemIcon id={use.item} />} {use.text}
        </div>
      )}
    </section>
  );
}

const itemName = (id: SnackId | MoveId) =>
  (id in SNACKS ? SNACKS[id as keyof typeof SNACKS] : MOVES[id as keyof typeof MOVES]).name;

/** One of your three between battles: name, strength, and the snack they carry. */
function CoachCard({
  unit,
  order,
  selected,
  offered,
  onClick,
  onMove,
}: {
  unit: DojoUnit;
  /** Who fights when. The order often decides a battle. */
  order: string;
  selected: boolean;
  /** The snack in your hand, if any: pressing gives it. */
  offered?: SnackId;
  onClick: () => void;
  /** Along the line by one, with the arrow keys: -1 is nearer the front. */
  onMove?: (by: number) => void;
}) {
  const held = unit.held ? SNACKS[unit.held] : null;
  return (
    <button
      type="button"
      onKeyDown={(e) => {
        const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (!way || !onMove) return;
        e.preventDefault();
        // On a wide screen the line runs from the middle outwards, so the cards run right to left.
        onMove(getComputedStyle(e.currentTarget.parentElement!).direction === "rtl" ? -way : way);
      }}
      className={`coach${selected ? " is-selected" : ""}${offered ? " is-asked" : ""}`}
      aria-pressed={offered ? undefined : selected}
      disabled={!!offered && unit.held === offered}
      aria-label={offered ? `Give ${SNACKS[offered].name} to ${unit.name}${held ? `, and take ${held.name} back` : ""}` : `${order} in line: ${unit.name}, ${unit.atk} attack, ${unit.hp} health${unit.charged ? ", Mega bar full" : ""}${held ? `, carrying ${held.name}` : ""}. Arrow keys move them along the line, or press two to swap`}
      onClick={onClick}
    >
      <small>{order}</small>
      <strong>{unit.name}</strong>
      <span>
        ⚔ {unit.atk} ♥ {unit.hp}
      </span>
      <i className={held ? "is-full" : ""}>{held && <ItemIcon id={held.id} />}</i>
    </button>
  );
}

/** Sliding the cards along the line, as you can the Finiboos above them. */
function useSlideCards(move: (from: number, to: number) => void) {
  const held = useRef<{ card: HTMLElement; id: number; x: number; moved: boolean } | null>(null);
  const slid = useRef(false);
  const cards = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>(".coach")];
  const drop = () => {
    held.current?.card.style.removeProperty("translate");
    held.current?.card.classList.remove("is-slid");
    held.current = null;
  };
  return {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      slid.current = false;
      const card = (e.target as HTMLElement).closest<HTMLElement>(".coach:not(.is-asked)");
      if (card && !held.current && e.button === 0) held.current = { card, id: e.pointerId, x: e.clientX, moved: false };
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      const h = held.current;
      if (!h || h.id !== e.pointerId) return;
      const dx = e.clientX - h.x;
      if (!h.moved && Math.abs(dx) < 8) return;
      if (!h.moved) e.currentTarget.setPointerCapture(e.pointerId);
      h.moved = slid.current = true;
      h.card.classList.add("is-slid");
      h.card.style.translate = `${dx}px 0`;
    },
    onPointerUp(e: React.PointerEvent<HTMLElement>) {
      const h = held.current;
      if (!h || h.id !== e.pointerId) return;
      const row = cards(e.currentTarget), from = row.indexOf(h.card), moved = h.moved;
      drop();
      if (!moved) return;
      const away = (c: HTMLElement) => { const r = c.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - e.clientX); };
      move(from, row.reduce((best, c, i) => (away(c) < away(row[best]) ? i : best), from));
    },
    onPointerCancel: drop,
    /** Letting go after a slide is not a press. */
    onClickCapture(e: React.MouseEvent) {
      if (slid.current) e.stopPropagation();
      slid.current = false;
    },
  };
}

/** "Steps in: blocks 1 hit" reads "Blocks 1 hit". */
const plain = (summary: string) => summary.replace(/^Steps in: (.)/, (_, c: string) => c.toUpperCase());
const stars = (u: DojoUnit) => ((u.moveLv ?? 1) > 1 ? ` ${"★".repeat(u.moveLv ?? 1)}` : "");

/** Everything about the Fini you tapped, so the cards themselves can stay short. */
function CoachDetail({ unit, index }: { unit: DojoUnit; index: number }) {
  const move = MOVES[unit.move];
  const held = unit.held ? SNACKS[unit.held] : null;
  return (
    <div className="camp-note is-detail" role="status">
      <span>
        <ItemIcon id={move.id} /> {move.name}
        {stars(unit)}: {plain(move.summary)}
      </span>
      {held && (
        <span>
          <ItemIcon id={held.id} /> {held.name}: {held.summary}
        </span>
      )}
      <b>Press another to swap places. {unit.name} fights {["first", "second", "last"][index]}.</b>
    </div>
  );
}

const WATCHED = "fini-dojo-watched";
/** Remembers how far into a battle you got. A battle is known by the seed it began from. */
function keepWatched(battle: number, at: number) {
  try { localStorage.setItem(WATCHED, `${battle}:${at}`); } catch { /* it plays from the start next time */ }
}
function watchedTo(run: DojoRun): number {
  if (run.phase !== "battle" || !run.battle || run.before === undefined) return 0;
  const last = run.battle.frames.length - 1;
  if (run.settled) return last;
  const [battle, at] = (localStorage.getItem(WATCHED) ?? "").split(":").map(Number);
  return battle === run.before && at > 0 ? Math.min(at, last) : 0;
}
const isEnd = (run: DojoRun, at: number) => run.phase === "battle" && at > 0 && at >= (run.battle?.frames.length ?? 0) - 1;
const fightingLive = (run: DojoRun, at: number) => run.phase === "battle" && at < run.battle!.frames.length - 1;
/** Extra seconds before a Mega lands, while you still have your big move. */
const BREATH = 2;
/** How fast the deciding moment is shown again. */
const SLOWLY = 0.6;

type Give = { snack: SnackId; target: number; gain: number };

/** How much each snack in the bag would help on each of your three. Null where it can't be given. */
function useGains(run: DojoRun, on: boolean): Give[] {
  const { team, rival, bag, phase } = run;
  return useMemo(() => {
    if (!on || phase !== "camp") return [];
    const now = trial(team, rival);
    return [...new Set(bag)].flatMap((snack) =>
      team.flatMap((u, target) => {
        const given = giveSnack(u, snack);
        return given ? [{ snack, target, gain: better(now, trial(team.map((x, k) => (k === target ? given.unit : x)), rival)) }] : [];
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, phase, team, rival, bag]);
}
const bestOf = (gains: Give[]): Give | null =>
  gains.reduce<Give | null>((best, g) => (g.gain >= WORTH_IT && g.gain > (best?.gain ?? 0) ? g : best), null);
/** Smaller changes than this are mostly luck. */
const WORTH_IT = 4;

/** Whether who goes first decides much of this battle, however your three stand now. Says nothing about who is ahead. */
function useOrderMatters(run: DojoRun, on: boolean): boolean {
  const { team, rival, phase } = run;
  return useMemo(() => {
    if (!on || phase !== "camp" || team.length !== 3) return false;
    const all = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((o) => trial(o.map((k) => team[k]), rival, 16).won);
    return Math.max(...all) - Math.min(...all) >= 60;
  }, [on, phase, team, rival]);
}

/** After a battle: Coach's Grade plus what every item and move actually did. */
function ItemRecap({ battle, faces }: { battle: NonNullable<DojoRun["battle"]>; faces: Faces }) {
  const grade = battle.grade;
  const together = battle.frames.flatMap((f) => (f.teamUp?.side === "you" ? [f.teamUp] : []));
  return (
    <section className="recap" aria-label="How your items did">
      <div className="recap__head">
        <h2>What happened</h2>
        {grade && (
          <div className={`recap__grade is-${grade.letter.toLowerCase()}`}>
            <b>Grade {grade.letter}</b>
          </div>
        )}
      </div>
      <div>
        {recapItems(battle).map(({ unit, rows }) => (
          <article key={unit.tokenId}>
            <Face unit={unit} faces={faces} />
            <div>
              <strong>{unit.name}</strong>
              {together
                .filter((x) => x.front === unit.tokenId)
                .map((x) => (
                  <p key={x.id} className="is-good">
                    {teamUp(x.id).name} with {battle.frames[0].you.find((u) => u.tokenId === x.back)?.name}: {teamUp(x.id).does}
                  </p>
                ))}
              {rows.map((r) => (
                <p key={r.name} className={r.worked ? "is-good" : ""}>
                  <i><ItemIcon id={r.id} /></i> <span>{r.text}</span>
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ItemGuide({ mine }: { mine: DojoUnit["family"][] }) {
  return (
    <>
      <p>
        A cup is three battles. The last is against the boss, and beating or drawing with them wins the trophy. A loss costs
        a heart, and the cup ends early if you run out. Slide your three along the line to change who fights first, or
        select one and tap another to swap.
      </p>
      <p>
        <b>Your one big move:</b> once in every battle you can block the next blow, or tell yours to strike with
        everything. Rivals don’t get one. Pick your moment.
      </p>
      <p>
        <b>Bosses:</b> each one has a rule of its own. You see it before you pack, so bring something for it.
      </p>
      <p>
        <b>Surprises:</b> after the first and second battles, three things float down and you take one. It could be a
        snack, a full Mega bar, a fallen star, a picnic, or a rival who wants to join you until the cup ends.
      </p>
      <p>
        <b>Your bag:</b> you pack it once, before the cup, and it has to last until the end. Between battles you
        hand snacks out. Each Finiboo carries one and uses it by itself at the right moment. If it wasn’t needed,
        they keep it for the next round.
      </p>
      <p>
        <b>Favourites:</b> every family has a snack it loves. Give a Finiboo its favourite and it also gains extra
        health for the rest of the cup.
      </p>
      <ul>
        {SNACK_LIST.map((s) => {
          const fans = FAMILIES.filter((f) => FAVES[f].item === s.id);
          return (
            <li key={s.id} style={{ background: `color-mix(in srgb, ${familyColor(fans[0])} 20%, #fffdf7)` }}>
              <h3>
                <ItemIcon id={s.id} /> {s.name}
                {fans.some((f) => mine.includes(f)) && <span>A favourite of yours</span>}
              </h3>
              <div>
                {s.summary}.
              </div>
              {fans.map((f) => (
                <div key={f}>
                  <b>
                    ♥ {familyEmoji(f)} {familyLabel(f)}
                  </b>{" "}
                  {FAVES[f].why}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      <p>
        <b>Good pairs:</b> an Acorn and Shell Up make two shields. Chili makes Megas and strong matchups hit
        even harder. A shield stops even a Mega, and a Lucky Charm survives one.
      </p>
    </>
  );
}

/** What a loss costs: the cup ends when they are gone. */
const Hearts = ({ left, of }: { left: number; of: number }) => (
  <div className="fight-hearts" role="img" aria-label={`${left} of ${of} hearts left`}>
    {Array.from({ length: of }, (_, i) => (
      <svg key={i} viewBox="0 0 24 24" className={i < left ? "is-on" : ""}><path d="M12 20.500 4.200 12.800a5 5 0 0 1 7.100-7.100l.7.800.7-.8a5 5 0 0 1 7.100 7.100Z" /></svg>
    ))}
  </div>
);

/** The whole system on one page, with your own families first. */
function MatchupGuide({
  dialog,
  mine,
  leave,
}: {
  dialog: React.RefObject<HTMLDialogElement>;
  mine: DojoUnit["family"][];
  leave?: () => void;
}) {
  const [tab, setTab] = useState<"families" | "items" | "pairs">("families");
  const order = [...FAMILIES].sort((a, b) => Number(mine.includes(b)) - Number(mine.includes(a)));
  return (
    <dialog
      ref={dialog}
      className="matchups"
      aria-labelledby="matchups-title"
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="matchups__in">
        <header>
          <h2 id="matchups-title">{{ families: "Who beats who?", items: "Snacks", pairs: "Team-ups" }[tab]}</h2>
          <button type="button" className="fb-button fb-button--light" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        <div className="matchups__tabs">
          <button type="button" aria-pressed={tab === "families"} onClick={() => setTab("families")}>
            Families
          </button>
          <button type="button" aria-pressed={tab === "items"} onClick={() => setTab("items")}>
            Snacks
          </button>
          <button type="button" aria-pressed={tab === "pairs"} onClick={() => setTab("pairs")}>
            Team-ups
          </button>
        </div>
        {tab === "pairs" ? (
          <TeamUpBook />
        ) : tab === "items" ? (
          <ItemGuide mine={mine} />
        ) : (
          <>
            <p>
              Every family is strong against two others and weak against two. A strong hit does half as much
              damage again.
            </p>
            <p>
              <b>Mega attacks:</b> each attack fills the gold bar under your Finiboo’s health. Once it is full, the next
              attack is a Mega that hits twice as hard. A really bad blow knocks the bar back. Chamomile keeps it
              steady, a Fizzy Pop fills it straight away, and a Chili Scarf fills it faster. A shield can still block a
              Mega.
            </p>
            <ul>
              {order.map((f) => (
                <li key={f} style={{ background: `color-mix(in srgb, ${familyColor(f)} 20%, #fffdf7)` }}>
                  <h3>
                    {familyEmoji(f)} {familyLabel(f)}
                    {mine.includes(f) && <span>Yours</span>}
                  </h3>
                  {BEATS[f].map((x) => (
                    <div key={x.family}>
                      <b>
                        ▲ {familyEmoji(x.family)} {familyLabel(x.family)}
                      </b>{" "}
                      {x.why}
                    </div>
                  ))}
                  <div className="is-bad">
                    <b>▼</b>{" "}
                    {FAMILIES.filter((o) => whyStrong(o, f))
                      .map((o) => `${familyEmoji(o)} ${familyLabel(o)}`)
                      .join(", ")}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {leave && (
          <button type="button" className="fight-link" onClick={leave}>
            Leave this cup
          </button>
        )}
      </div>
    </dialog>
  );
}

export function DojoPage() {
  const key = useAccount((s) => [s.id, ...(s.starters ?? [])].join("-"));
  return <Tournament key={key} />;
}
/** Your best bud says something out loud before and after a battle, if they're on the team. */
function BattleBud({ team, moment }: { team: DojoRun["team"]; moment: Moment }) {
  const bud = useBestBud((s) => s.bestBud);
  const text = useMemo(() => line(moment), [moment]);
  if (!bud || !team.some((u) => u.tokenId === bud)) return null;
  return <BudSpeech className="battle-bud" tokenId={bud} text={text} mood={moment === "lost" ? "sad" : moment === "boss" || moment === "draw" ? "calm" : "happy"} />;
}

/** Replays the coming fight many times, only to pick which item to suggest. Players never see the
 *  number: how a battle goes is a surprise. */
const trial = (team: DojoUnit[], rival: DojoUnit[], n = 40) => {
  let won = 0, left = 0;
  const health = (side: DojoUnit[]) => side.reduce((sum, u) => sum + Math.max(0, u.hp), 0);
  for (let i = 0; i < n; i++) {
    const { outcome: o, frames } = resolveDojoBattle(team, rival, 7919 * (i + 1));
    const end = frames[frames.length - 1];
    won += o === "you" ? 1 : o === "draw" ? 0.5 : 0;
    left += health(end.you) - health(end.them);
  }
  return { won: (won / n) * 100, left: left / n };
};
type Trial = ReturnType<typeof trial>;
/** How much a change helps. Far behind, one snack rarely turns a battle, so there a closer fight counts too. */
const better = (was: Trial, now: Trial) => now.won - was.won + (was.won < 50 ? 2 * Math.max(0, now.left - was.left) : 0);

/** 1× → 2× → 3× battle playback, remembered between visits. Takes effect from the next beat. */
function SpeedButton() {
  const [n, setN] = useState(chosenSpeed());
  return (
    <button
      type="button"
      className="fight-chip"
      aria-label={`Battle speed ${n}×`}
      onClick={() => { const next = n === 3 ? 1 : n + 1; setPlaybackSpeed(next); setN(next); }}
    >
      {n}×
    </button>
  );
}

/** `port` is there when this is a battle with a friend who is there now. */
export function Tournament({ port }: { port?: Port<LivePlay> }) {
  const starters = useAccount((s) => s.starters);
  const names = useFiniNames((s) => s.namesByToken);
  const teamName = useTeamStore((s) => s.teamName);
  const { owner, cup, save, recordBattleResult, paid, unsaved, teamUps, daily, resting } = useDojoCareer();
  const [initial] = useState(() => newDojoRun(Math.floor(Math.random() * 2147483647), starters, names));
  // A cup that ended on an earlier visit has had its party.
  const [past] = useState(() => (cup && (cup.phase === "won" || cup.phase === "lost") ? cup : null));
  const compatible = cup && cup !== past && (!starters || starters.every((id) => yours(cup).some((u) => u.tokenId === id)));
  const [practice, practiceWith] = useState<Practice | null>(() => (port ? { run: initial, live: true } : null));
  const chosen = compatible ? cup : (resting[squadKey(initial)] ?? initial);
  /** A battle with a friend who is there now. */
  const live = useLiveBattle(port, port?.own ?? []);
  const run = live?.run ?? practice?.run ?? chosen;
  useEffect(() => {
    const live = useDojoCareer.getState();
    // A very quick tap can enter a cup before this first save runs; never write over that newer cup.
    if (compatible || owner !== live.owner || cup !== live.cup) return;
    const parked = { ...resting };
    if (cup && (cup.phase === "camp" || cup.phase === "battle")) parked[squadKey(cup)] = cup;
    delete parked[squadKey(chosen)];
    save({ cup: chosen, resting: parked });
  }, [compatible, owner, cup, chosen, resting, save]);
  const setRun = (next: DojoRun) => {
    if (live) return live.lineUp(next);
    if (!practice) return save({ cup: next });
    practiceWith({ ...practice, run: next });
    if (practice.daily && daily) save({ daily: { ...daily, run: next } });
  };
  // A friend's invite opens the club over this screen; it must not count as entering a cup.
  const [invited, setInvited] = useState(() => /^#v1\./.test(location.hash));
  // Dev-only: /run?cups shows the cup screen without touching a run in progress.
  const cupsPreview = import.meta.env.DEV && new URLSearchParams(location.search).has("cups");
  const ladder =
    cupsPreview ||
    (!practice &&
    !run.entered &&
    run.phase === "camp" &&
    run.round === 1 &&
    !invited);
  useCupGhosts(run, !practice && !ladder && !!compatible);
  useLeagueGroup();
  const [recap, expand] = useState(false);
  const [firstCup, openAt] = useState<Tier>();
  /** Has seen who waits at the end of this cup, so can go on to pack. */
  const [met, meet] = useState(false);
  /** The snack lifted out of the basket, by its place in it. */
  const [lifted, lift] = useState<number | null>(null);
  /** The last thing given, until the next change: one tap gives, so one tap must take it back. */
  const [lastGift, setLastGift] = useState<{ text: string; snack: SnackId; before: DojoRun; after: DojoRun } | null>(null);
  /** Who got a snack this round, so giving, undoing and giving again counts once. */
  const treated = useRef(new Set<number>());
  function switchMode(next: Practice | null) {
    if (port) return port.leave();
    setSelectedSlot(null);
    meet(false);
    // Coming back from trying a lost battle again: that battle is over, so it doesn't play a second time.
    const back = !next && chosen.phase === "battle" ? chosen.battle : undefined;
    const at = back ? back.frames.length - 1 : next ? watchedTo(next.run) : 0;
    setFrameIdx(at);
    setAgain(isEnd(next?.run ?? chosen, at) ? "seen" : "no");
    expand(false);
    lift(null);
    practiceWith(next);
  }
  /** Today's cup, from wherever you left it. */
  function openDaily() {
    const day = dayOf(), go = daily?.day === day ? daily : newGo(day);
    if (go !== daily) save({ daily: go });
    switchMode({ run: go.run, daily: true });
  }
  const openLatest = useRef(openDaily);
  openLatest.current = openDaily;
  useEffect(() => {
    const open = () => {
      // "weekly" is what links said when this was a puzzle.
      if (!/^#(daily|weekly)$/.test(location.hash)) return;
      history.replaceState(history.state, "", location.pathname + location.search);
      openLatest.current();
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  // Coming back to a battle carries on from where you were, or on its result if you saw the end.
  const [frameIdx, setFrameIdx] = useState(() => (live ? 0 : watchedTo(run)));
  const keeps = !live && (!practice || !!practice.daily) && run.phase === "battle" ? run.before : undefined;
  useEffect(() => {
    if (keeps !== undefined) keepWatched(keeps, frameIdx);
  }, [keeps, frameIdx]);

  /** The moment that decided it, shown once more after the last blow: not yet, now, or done. */
  const [again, setAgain] = useState<"no" | "now" | "seen">(() => (isEnd(run, frameIdx) ? "seen" : "no"));
  const turn = useMemo(() => (run.phase === "battle" && run.battle ? turningPoint(run.battle) : null), [run.phase, run.battle]);

  const playing = run.phase === "battle" ? run.battle?.frames[frameIdx] : undefined;
  /** A live battle starts from its beginning, or from where a reload left it. */
  const bout = !!live?.bout;
  useEffect(() => {
    if (!bout || !live) return;
    const last = live.run.battle!.frames.length - 1, at = Math.min(live.mine.at, last);
    setFrameIdx(at);
    setAgain(at === last ? "seen" : "no");
    setSelectedSlot(null);
    lift(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bout]);
  /** Somebody's next attack is a Mega and there is a big move left: a breath to think. Both phones wait alike. */
  const tense = !!playing && frameIdx > 0 && !(live ? live.spent : run.big) && [playing.you, playing.them].some((side) => (side.find((u) => u.hp > 0)?.sparks ?? 0) >= MEGA_FULL);
  const began = useRef({ playing, at: performance.now() });
  useEffect(() => {
    if (run.phase !== "battle" || !run.battle) return;
    if (began.current.playing !== playing) began.current = { playing, at: performance.now() };
    if (frameIdx >= run.battle.frames.length - 1) return;
    const { frames } = run.battle;
    const long = ((beatSeconds(frames[frameIdx], frameIdx, frames[frameIdx - 1]) + (tense ? BREATH : 0)) * 1000) / playbackSpeed();
    // Making your big move changes what comes next, not how far this moment has got.
    const t = setTimeout(
      () => (step.current ? step.current(frameIdx + 1) : setFrameIdx((i) => Math.min(frames.length - 1, i + 1))),
      Math.max(300, long - (performance.now() - began.current.at)),
    );
    return () => clearTimeout(t);
  }, [run.phase, run.battle, frameIdx, playing, tense]);

  /** Playing live, the next moment waits until both have seen this one. */
  const step = useRef<((at: number) => void) | null>(null);
  step.current = live ? live.reach : null;
  const onward = !!live && fightingLive(run, frameIdx) && live.mayShow(frameIdx + 1);
  useEffect(() => {
    if (onward) setFrameIdx((i) => i + 1);
  }, [onward, frameIdx]);

  /** The cup to open next. After a loss that is the same one again. */
  function startNew(next?: Tier) {
    openAt(next);
    setSelectedSlot(null);
    setFrameIdx(0);
    setAgain("no");
    expand(false);
    setRun(newDojoRun(Math.floor(Math.random() * 2147483647), starters, names));
  }

  function handleUnitClick(idx: number) {
    if (run.phase !== "camp") return;
    if (lifted !== null) {
      give(run.bag[lifted], idx);
    } else if (selectedSlot === null) {
      setSelectedSlot(idx);
    } else if (selectedSlot === idx) {
      setSelectedSlot(null);
    } else {
      setRun(stepDojo(run, { type: "swap", from: selectedSlot, to: idx }));
      setSelectedSlot(null);
    }
  }

  function moveUnit(from: number, to: number) {
    if (run.phase !== "camp" || to < 0 || to >= run.team.length || to === from) return;
    setSelectedSlot(null);
    setRun(stepDojo(run, { type: "move", from, to }));
  }
  const slideCards = useSlideCards(moveUnit);

  function give(snack: SnackId, targetIndex: number) {
    const next = stepDojo(run, { type: "give", snack, targetIndex });
    if (next === run) return;
    setRun(next);
    setSelectedSlot(null);
    lift(null);
    const { tokenId, name } = run.team[targetIndex];
    setLastGift({ text: `${name} got ${SNACKS[snack].name}`, snack, before: run, after: next });
    if (!practice && !treated.current.has(tokenId)) useDaily.getState().bump("camp");
    treated.current.add(tokenId);
  }

  function fight() {
    lift(null);
    if (live) return live.ready(true);
    setLastGift(null);
    treated.current.clear();
    // A cup battle needs a proper entry (energy paid, gear worn). Friendlies are practice runs.
    if (!practice && !run.entered && run.round === 1) {
      setInvited(false);
      return;
    }
    setSelectedSlot(null);
    setFrameIdx(0);
    setAgain("no");
    setRun(stepDojo(run, { type: "fight" }));
  }

  function bigMove(kind: BigMove["kind"]) {
    chargeSound();
    if (live) return live.move(kind, frameIdx);
    setRun(stepDojo(run, { type: "big", move: { kind, after: frameIdx } }));
  }

  /** The battle just lost, from the start, for nothing. */
  const tryAgain = () => switchMode({ run: { ...run, phase: "camp", battle: undefined, settled: undefined, big: undefined, seed: run.before! }, retry: true });

  /** Pays for a cup battle as soon as its result is up, so leaving then loses nothing. */
  function settle(): DojoRun | null {
    if (!run.battle || run !== useDojoCareer.getState().cup) return null;
    if (run.settled) return run.settled;
    const next = recordBattleResult(run, stepDojo(run, { type: "continue" }));
    if (!next) return null;
    // Snacks are earned by playing: one per win, and a cup pays a big hamper plus gear.
    const pantry = useEnergy.getState();
    if (run.battle.outcome === "you") {
      pantry.addSnacks(drawSnacks(run.seed * 31 + run.round, 1));
      useDaily.getState().bump("win1");
      useDaily.getState().bump("win2");
    }
    const ids = yours(run).map((u) => u.tokenId);
    const rival = run.matched === "boss" ? bossFor(run.tier).unit.name : run.rivalLabel;
    if (next.phase === "won") remember("cup", "🏆", `We won the ${cupFor(run.tier).name} Cup. I've slept in the ribbon ever since.`, ids);
    else if (run.battle.outcome === "you") remember(run.matched === "boss" ? "boss" : "win", run.matched === "boss" ? "👑" : "⚔️", run.matched === "boss" ? `We beat ${rival}! My knees were knocking so loudly that it thought there were two of me.` : `We beat ${rival} today. I did the squeak. It works.`, ids);
    else if (run.battle.outcome === "them") remember("loss", "🌧️", `We lost to ${rival}. I sulked for a while. Then I had an idea, so now I want another go.`, ids);
    if (next.phase === "won") {
      const prize = cupPrize(run.tier, run.seed);
      pantry.addSnacks(prize.snacks);
      pantry.addGear(prize.gear);
    }
    if (next.phase === "lost") pantry.loseCup(starters ?? []);
    return next;
  }

  function advance() {
    if (!run.battle) return;
    if (live) return live.next();
    if (practice?.daily && daily) {
      const go = goOn({ ...daily, run });
      save({ daily: go });
      if (isOver(go)) useAccount.getState().addStars(DAILY_STARS[go.run.phase === "won" ? "won" : "lost"]);
      switchMode({ run: go.run, daily: true });
      return;
    }
    if (practice) {
      switchMode(null);
      return;
    }
    const next = settle();
    if (!next) return;
    save({ cup: next });
    expand(false);
    setFrameIdx(0);
    setAgain("no");
  }

  function leaveCup() {
    if (window.confirm(`Leave the ${cupFor(run.tier).name} Cup? Your Finiboos keep all their XP.`)) startNew(run.tier);
  }

  const guide = useRef<HTMLDialogElement>(null);
  const campFrame = useMemo<DojoFrame>(
    () => ({ you: run.team, them: run.rival, hits: [], notes: [] }),
    [run.team, run.rival],
  );
  /** The moment on screen. */
  const at = again === "now" && turn ? turn.at : frameIdx;
  const frame = run.phase === "battle" && run.battle ? run.battle.frames[at] : campFrame;
  const [faces, setFaces] = useState<Faces>({});
  const onFace = useCallback((id: number, url: string) => setFaces((f) => ({ ...f, [id]: url })), []);
  const fighting = run.phase === "battle";
  const beat = useDojoBeat(frame, run.battle?.frames[at - 1], !fighting || at === 0 || again === "seen");
  const battleDone = !!run.battle && frameIdx >= run.battle.frames.length - 1;
  const watching = fighting && !battleDone;
  const finish = live?.finish, outcome = run.battle?.outcome;
  useEffect(() => {
    if (finish && battleDone && outcome) finish(outcome);
  }, [finish, battleDone, outcome]);
  const [waving, setWaving] = useState<{ you?: boolean; them?: boolean }>({});
  const waveFrom = useCallback((side: "you" | "them") => {
    setWaving((w) => ({ ...w, [side]: true }));
    return setTimeout(() => setWaving((w) => ({ ...w, [side]: false })), 2600);
  }, []);
  const theirWaves = live?.waves ?? 0, wavesSeen = useRef(theirWaves);
  useEffect(() => {
    if (theirWaves > wavesSeen.current) waveFrom("them");
    wavesSeen.current = theirWaves;
  }, [theirWaves, waveFrom]);
  const nextBeat = () => (again === "now" ? endReplay() : setFrameIdx((i) => Math.min(run.battle!.frames.length - 1, i + 1)));
  const endReplay = useCallback(() => {
    setSlow(1);
    setAgain("seen");
  }, []);
  useEffect(() => {
    if (!fighting || !battleDone || again !== "no" || !beat.settled) return;
    const last = run.battle!.frames.length - 1;
    // Nothing to show again when it was the very last blow, which they have just seen, or when less motion is asked for.
    if (!turn || turn.at >= last || matchMedia("(prefers-reduced-motion: reduce)").matches) return setAgain("seen");
    const t = setTimeout(() => {
      setSlow(SLOWLY);
      setAgain("now");
    }, 900);
    return () => clearTimeout(t);
  }, [fighting, battleDone, again, beat.settled, turn, run.battle]);
  useEffect(() => {
    if (again !== "now" || !run.battle || !turn) return;
    const { frames } = run.battle;
    const t = setTimeout(endReplay, (beatSeconds(frames[turn.at], turn.at, frames[turn.at - 1]) * 1000) / playbackSpeed());
    return () => clearTimeout(t);
  }, [again, run.battle, turn, endReplay]);
  useEffect(() => () => setSlow(1), []);

  /** Team-ups go in the notebook as they are seen, with who did them. */
  const freshPairs = useRef(new Set<string>());
  const pairNow = fighting && again === "no" ? frame.teamUp : undefined;
  if (pairNow?.side === "you" && !teamUps[pairNow.id]) freshPairs.current.add(pairNow.id);
  useEffect(() => {
    if (!fighting || !run.battle || !beat.settled) return;
    const found = { ...teamUps };
    for (const { teamUp: t } of run.battle.frames.slice(0, frameIdx + 1)) if (t?.side === "you") found[t.id] ??= [t.front, t.back];
    if (Object.keys(found).length > Object.keys(teamUps).length) save({ teamUps: found });
  }, [fighting, run.battle, beat.settled, frameIdx, teamUps, save]);
  const first = frame.hits[0];
  const nextHit = fighting && !beat.settled ? frame.hits[beat.landed] : undefined;
  /** Seconds from when the last shot landed (or the beat began) to when the next one starts. */
  const nextShotIn = nextHit
    ? shotAt(frame.hits, beat.landed) - (beat.landed ? shotAt(frame.hits, beat.landed - 1) + LAND_AT : 0)
    : 0;
  const opener =
    first &&
    !frame.entrants &&
    frame[first.targetSide === "you" ? "them" : "you"].find((u) => u.tokenId === first.attackerId);
  /** Items show their effect the moment the hit that set them off lands. */
  const usesNow = (fighting && frame.uses ? frame.uses : []).filter((x) =>
    // Eating waits until every blow has landed.
    x.hit === undefined && !isEaten(x) ? true : beat.settled || (!isEaten(x) && x.hit !== undefined && x.hit < beat.landed),
  );
  const itemOf = (side: "you" | "them") => {
    const u = beat.shown[side][beat.lead[side]];
    const mine = usesNow.filter((x) => x.side === side && x.tokenId === u.tokenId);
    return { use: mine.find(isEaten) ?? mine[mine.length - 1], spent: !!u.spent || mine.some((x) => x.item === u.held) };
  };
  /** The cup of the day and friendlies are for working out alone, so they get no hints. */
  const gains = useGains(run, !practice && !ladder);
  const tip = bestOf(gains);
  const orderMatters = useOrderMatters(run, !practice && !ladder);
  const swapped = tip && run.team[tip.target].held;
  // Any other change makes the undo out of date.
  const undo = lastGift?.after === run ? lastGift : null;
  const previous = run.battle?.frames[at - 1];
  const handoff =
    previous && beat.settled && !battleDone
      ? (["you", "them"] as const)
          .flatMap((side) => {
            const outgoing = previous[side].find((u) => u.hp > 0);
            const incoming = frame[side][beat.lead[side]];
            return outgoing && outgoing.tokenId !== incoming.tokenId
              ? [incoming.name + " steps in for " + outgoing.name]
              : [];
          })
          .join(" · ")
      : "";
  const treats = beat.settled && !battleDone ? usesNow.filter(isEaten) : [];
  const statusLine =
    run.phase === "battle" && run.battle
      ? battleDone && beat.settled
        ? run.battle.summary
        : frameIdx === 0
          ? `${run.rivalLabel} would like to battle!`
          : treats.length
            ? treats.map((x) => `${x.name} had some ${itemName(x.item as SnackId)}! ${x.text.replace("Yum! ", "")}`).join(" · ")
          : beat.landed > 0 && !(beat.settled && frame.notes.length)
            ? frame.hits[beat.landed - 1].note
            : opener && !beat.settled
              ? `${opener.name} uses ${first.mega ? "Mega " : ""}${ATTACKS[opener.family].name.replace("!", "")}!`
              : frame.notes.slice(0, 2).join(" · ") || "Ready!"
      : run.matched === "player"
              ? "Scout their lineup, then choose your order"
              : `${teamName} vs ${run.rivalLabel}`;

  const over = fighting && battleDone && beat.settled && again === "seen";
  const paidNow = useRef(settle);
  paidNow.current = settle;
  const due = over && !practice && !live && !run.settled;
  useEffect(() => {
    if (due) paidNow.current();
  }, [due]);

  if (ladder)
    return (
      <CupLadder
        first={firstCup}
        enter={(tier) =>
          setRun({
            ...(() => {
              const r = newDojoRun(Math.floor(Math.random() * 2147483647), starters, names, tier);
              // Gear from the Pantry is worn into this cup and used up.
              const steps = useAwaken.getState().steps;
              const awoke = r.team.map((u) => { const f = roster.find((x) => x.tokenId === u.tokenId); return f ? awaken(u, f, steps[u.tokenId] ?? 0) : u; });
              const team = applyGear(awoke, useEnergy.getState().takeGearForCup(starters ?? []));
              return { ...r, team, packing: bagRoom() };
            })(),
            entered: true,
          })
        }
      >
        <div className="cup-more">
          <button type="button" className="is-today" onClick={openDaily}>
            <b>Cup of the day</b> {daily?.day === dayOf() ? (isOver(daily) ? "Done for today" : "Carry on") : "One go each"}
          </button>
          <TeamUpButton />
          <Link to={INVITE}>Play a friend</Link>
          <Link to={GAMES_PAGE}>All games</Link>
        </div>
        <DojoClub cup={run} play={switchMode} className="fight-link" />
      </CupLadder>
    );
  const tournament = cupFor(run.tier);
  if (!practice && run.packing)
    return met ? (
      <PackBag team={run.team} size={run.packing} boss={bossFor(run.tier)} go={(bag) => useEnergy.getState().packForCup(bag) && setRun(stepDojo(run, { type: "pack", bag }))} />
    ) : (
      <MeetBoss tier={run.tier} go={() => meet(true)} />
    );
  const isDaily = !!practice?.daily;
  if (isDaily && daily && isOver(daily)) return <DailyEnd go={daily} back={() => switchMode(null)} />;
  if (isDaily && run.round === 1 && run.phase === "camp" && !met) return <MeetBoss tier={run.tier} say="See today's three" go={() => meet(true)} />;
  if ((!practice || isDaily) && run.phase === "camp" && run.offer)
    return <Surprises key={run.round} run={run} take={(index, target) => setRun(stepDojo(run, { type: "take", index, target }))} />;
  if (!practice && run.phase === "camp" && !run.matched && isOnline)
    return (
      <main className="fight is-waiting" role="status">
        <p>Finding a team…</p>
      </main>
    );
  if (run.phase === "won" || run.phase === "lost") return <CupEnd run={run} again={() => startNew(run.phase === "lost" ? run.tier : undefined)} />;

  /** Part of a cup, or a go at a battle from one. */
  const inCup = !practice || isDaily || !!practice.retry;
  const final = inCup && run.round >= TOTAL_ROUNDS;
  const inHand = lifted === null ? undefined : run.bag[lifted];
  const stake = live
    ? liveTitle(live).text
    : practice?.retry
    ? "The same battle again, for nothing. What would you change?"
    : practice && !isDaily
    ? "Just for fun. Nothing to lose."
    : final
      ? bossFor(run.tier).intro
      : isDaily && run.round === 1
        ? "Everyone gets these three today. Slide them into order."
      : !isDaily && run.hearts === 1
        ? "Lose this one and the cup is over."
        : run.round === 1
          ? "Slide yours into order. The first in line begins."
          : "Second of three.";
  const scored = run.battle?.outcome;

  const light = inCup ? roundLight(run.tier, run.round) : currentPhase();
  const known = teamUpsIn(run.team).filter(({ t }) => teamUps[t.id]);

  return (
    <main className={`fight ${fighting ? "is-battle" : "is-camp"}${over ? " is-over" : ""}`} data-phase={light}>
      <Suspense fallback={null}>
        <DojoArena3D
          frame={frame}
          beat={beat}
          onFace={onFace}
          world={run.tier ?? "meadow"}
          phase={light}
          final={final}
          frameIdx={run.phase === "battle" ? (again === "now" ? 1000 + at : frameIdx) : 0}
          battleDone={fighting && battleDone && again === "seen"}
          outcome={run.battle?.outcome ?? "draw"}
          mode={run.phase === "battle" ? "battle" : "camp"}
          selectedSlot={selectedSlot}
          onSelectUnit={handleUnitClick}
          onMoveUnit={moveUnit}
          waving={live ? waving : undefined}
        />
      </Suspense>
      {(live ? again === "now" : watching || again === "now") && <div className="fight-tap" aria-hidden="true" onClick={nextBeat} />}

      <header className="fight-top">
        {!live && (
          <Link to="/start" className="fight-chip" aria-label={`Back to ${teamName}`}>
            <Back />
          </Link>
        )}
        {(!practice || isDaily) && (
          <ol className="fight-path" aria-label={`${isDaily ? "Cup of the day" : `${tournament.name} Cup`}, battle ${run.round} of ${TOTAL_ROUNDS}`}>
            {Array.from({ length: TOTAL_ROUNDS }, (_, i) => (
              <li key={i} className={i + 1 < run.round ? "is-done" : i + 1 === run.round ? "is-now" : ""} />
            ))}
          </ol>
        )}
        {!practice && <Hearts left={(over && run.settled ? run.settled : run).hearts} of={tournament.hearts} />}
        {live && <LiveScore score={live.score} />}
        {live?.here ? (
          <button type="button" className="fight-chip" onClick={() => { live.wave(); waveFrom("you"); }}>
            Wave
          </button>
        ) : live ? (
          <span />
        ) : fighting ? (
          <SpeedButton />
        ) : (
          <button type="button" className="fight-chip" aria-label="How it works" onClick={() => guide.current?.showModal()}>
            ?
          </button>
        )}
      </header>

      {fighting && frameIdx === 0 && <div className="fight-iris" key={run.round} aria-hidden="true" />}

      {/* Speed lines are saved for Megas and hits that are strong against the rival. */}
      {nextHit && (windsUp(nextHit) || nextHit.multiplier > 1) && (
        <div
          className="fight-rush"
          key={`${at}-${again}-${beat.landed}`}
          aria-hidden="true"
          style={{ animationDelay: `${nextShotIn + FIRE_AT - 0.1}s` }}
        />
      )}
      {nextHit && windsUp(nextHit) && (
        <div
          className="fight-mega"
          key={`mega-${at}-${again}-${beat.landed}`}
          aria-hidden="true"
          style={{ animationDelay: `${nextShotIn - MEGA_WIND}s` }}
        >
          <span>{nextHit.big === "strike" ? `Everything, ${nextHit.attacker}!` : `Mega ${nextHit.attacker}!`}</span>
        </div>
      )}
      {pairNow && (
        <div className="fight-pair" key={`pair-${at}`} role="status">
          {pairNow.side === "you" && freshPairs.current.has(pairNow.id) && <em>New team-up</em>}
          <b>{teamUp(pairNow.id).name}</b>
          <small>{teamUp(pairNow.id).does}</small>
        </div>
      )}
      {fighting && again === "no" && frame.own && (
        <div className="fight-pair" key={`own-${at}`} role="status">
          <b>{frame.own.name}</b>
          <small>{frame.own.does}</small>
        </div>
      )}
      {again === "now" && <div className="fight-replay" aria-hidden="true" />}

      {fighting && !over && (
        <>
          <DuelHud
            faces={faces}
            side="you"
            units={beat.shown.you}
            start={run.battle!.frames[0].you}
            lead={beat.lead.you}
            {...itemOf("you")}
          />
          <DuelHud
            faces={faces}
            side="them"
            units={beat.shown.them}
            start={run.battle!.frames[0].them}
            lead={beat.lead.them}
            {...itemOf("them")}
          />
        </>
      )}
      {!fighting && (
        <div className="fight-title">
          <h1>{live ? liveTitle(live).title : final ? bossFor(run.tier).unit.name : run.rivalLabel}</h1>
          <p>{stake}</p>
        </div>
      )}
      {over && (
        <div className="fight-title is-big" role="status">
          <h1>{scored === "you" ? "You won!" : scored === "them" ? "They won" : "A draw"}</h1>
          <p>
            {live ? (live.keen ? "Your friend is ready for the next one." : live.here ? "" : "Your friend has gone.") : practice ? (isDaily ? (final ? "" : "On to the next one.") : practice.retry ? "Nothing won, something learned." : "Good practice.") : `+${starsForBattle(run, shareFor(run.settled ?? run, paid))} Stars, +${scored === "you" ? 30 : scored === "draw" ? 15 : 10} XP each`}
          </p>
          {turn && <p className="is-turn">Where it turned: {turn.line}</p>}
        </div>
      )}
      <MatchupGuide dialog={guide} mine={run.team.map((u) => u.family)} leave={practice || fighting ? undefined : leaveCup} />

      {recap && over && <ItemRecap battle={run.battle!} faces={faces} />}

      {over ? (
        <div className="fight-foot">
          {!practice && !recap && <BattleBud team={run.team} moment={scored === "you" ? "won" : scored === "draw" ? "draw" : "lost"} />}
          {scored === "them" && !isDaily && !live && run.before !== undefined && (
            <button type="button" className="fb-button is-star" onClick={practice && !practice.retry ? () => setRun({ ...run, phase: "camp", battle: undefined, big: undefined, seed: run.before! }) : tryAgain}>
              Try again for practice
            </button>
          )}
          <button type="button" className={`fb-button ${live ? "is-star" : "fb-button--light"}`} onClick={advance}>
            {live ? "Next" : practice && !isDaily ? "Back to the cup" : isDaily && final ? "See how you did" : final && scored !== "them" ? "Lift the trophy" : scored === "them" && !isDaily && (final || run.hearts === 1) ? "Continue" : "Next battle"}
          </button>
          <button type="button" className="fight-link" aria-expanded={recap} onClick={() => expand(!recap)}>
            {recap ? "Close" : "What happened?"}
          </button>
          {live && (
            <button type="button" className="fight-link" onClick={() => switchMode(null)}>
              Leave
            </button>
          )}
        </div>
      ) : again === "now" ? (
        <div className="fight-foot">
          <p className="fight-turn" role="status">
            <b>Where it turned</b>
            {turn!.line}
          </p>
        </div>
      ) : fighting ? (
        <div className="fight-foot">
          <button type="button" className="fight-says" aria-live="polite" onClick={live ? undefined : nextBeat}>
            {unsaved ? "Your progress can't be saved on this device." : handoff || statusLine}
          </button>
          <div className={`big-moves${tense && beat.settled && watching ? " is-now" : ""}`}>
            {!run.big ? (
              watching && (
                <>
                  <button type="button" onClick={() => bigMove("block")}>
                    <ItemIcon id="shell_up" />
                    <span>
                      Block <small>the next blow</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => bigMove("strike")}>
                    <ItemIcon id="first_bounce" />
                    <span>
                      Strike <small>with everything</small>
                    </span>
                  </button>
                </>
              )
            ) : (
              watching && !run.battle!.frames.slice(0, frameIdx + 1).some((f) => f.hits.some((h) => h.big)) && (
                <p className="is-set" role="status">
                  {run.big.kind === "block" ? "Ready to block" : "Ready to strike"}
                </p>
              )
            )}
          </div>
          {live ? (
            <LiveNote live={live} />
          ) : (
            <button
              type="button"
              className="fight-link"
              onClick={() => {
                setAgain("seen");
                setFrameIdx(run.battle!.frames.length - 1);
              }}
            >
              Skip to the end
            </button>
          )}
        </div>
      ) : (
        <div className="fight-foot">
          {/* One line of help at a time. */}
          {inHand ? (
            <div className="camp-note" role="status">
              <span>
                <b>Who gets the {SNACKS[inHand].name}?</b>
                <small>{SNACKS[inHand].summary}</small>
              </span>
            </div>
          ) : selectedSlot !== null ? (
            <CoachDetail unit={run.team[selectedSlot]} index={selectedSlot} />
          ) : tip ? (
            <div className="camp-note">
              <ItemIcon id={tip.snack} />
              <span>
                <b>
                  {SNACKS[tip.snack].name} for {run.team[tip.target].name}?
                </b>
                <small>
                  {SNACKS[tip.snack].summary}
                  {swapped && `. ${SNACKS[swapped].name} goes back`}
                </small>
              </span>
              <button type="button" className="fb-button" onClick={() => give(tip.snack, tip.target)}>
                Give
              </button>
            </div>
          ) : !undo ? (
            orderMatters && (
              <div className="camp-note">
                <span>
                  <b>The order matters here</b>
                  <small>The next one steps in when one is knocked out. Slide them to change places.</small>
                </span>
              </div>
            )
          ) : (
            <div className="camp-note" role="status">
              <ItemIcon id={undo.snack} />
              <span>
                <b>{undo.text}</b>
              </span>
              <button type="button" className="fb-button" onClick={() => setRun(undo.before)}>
                Undo
              </button>
            </div>
          )}
          <div className="coach-row" {...slideCards}>
            {run.team.map((u, i) => (
              <CoachCard key={u.tokenId} unit={u} order={["1st", "2nd", "3rd"][i]} selected={selectedSlot === i} offered={inHand} onClick={() => handleUnitClick(i)} onMove={inHand ? undefined : (by) => moveUnit(i, i + by)} />
            ))}
            {known.map(({ at: i, t }) => (
              <div key={t.id} className={`coach-pair is-${i}`}>
                <span>{t.name}</span>
              </div>
            ))}
          </div>
          <div className="fight-go">
            {run.bag.length > 0 && (
              <Basket
                bag={run.bag}
                verb="Take out"
                label={`Your basket, ${run.bag.length} left for this cup`}
                held={lifted}
                onPress={(i) => {
                  setSelectedSlot(null);
                  lift(lifted === i ? null : i);
                }}
              />
            )}
            <button type="button" className="fb-button is-star" disabled={live?.mine.ready} onClick={fight}>
              {live ? "Ready" : "Battle"}
            </button>
          </div>
          {live?.mine.ready && live.here && !live.theirs?.ready ? (
            <button type="button" className="fight-link" onClick={() => live.ready(false)}>
              Change something
            </button>
          ) : practice ? (
            <button type="button" className="fight-link" onClick={() => switchMode(null)}>
              {live ? "Leave" : isDaily ? "Carry on later" : "Back to the cup"}
            </button>
          ) : (
            invited && <DojoClub cup={run} play={switchMode} className="fight-link" />
          )}
        </div>
      )}
    </main>
  );
}
