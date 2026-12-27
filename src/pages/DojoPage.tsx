import { isOnline } from "../lib/supabase";
import { remember } from "../state/diaryStore";
import { StarsChip } from "../components/StarsChip";
import { useEnergy } from "../state/energyStore";
import { drawSnacks, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { bossFor } from "../game/dojo/bosses";
import { useDaily } from "../state/dailyStore";
import { useAwaken } from "../state/awakenStore";
import { roster } from "../game/run/roster";
import { awaken } from "../game/dojo";
import { BudSpeech } from "../components/BudSpeech";
import { useBestBud } from "../state/bestBud";
import { line, type Moment } from "../game/budTalk";
import { cupPrize } from "../game/dojo/cupPrize";
import { GEAR } from "../game/gear";
import { applyGear } from "../game/gear";
import { SnackBag } from "../components/SnackBag";
import { CupLadder } from "../components/CupLadder";
import { cupFor } from "../game/dojo/ladder";
import { useCupGhosts } from "../hooks/useCupGhosts";
import { useLeagueGroup } from "../hooks/useLeagueGroup";
import { DojoClub, type Practice } from "../components/DojoClub";
import { scoreLink } from "../game/dojo/shareLinks";
import { challengeScore } from "../game/dojo/challenges";
import { signature } from "../game/dojo/signatures";
import { squadKey, bondTitle } from "../state/dojoStore";
/**
 * Cozy Dojo (`/run`) — full-screen 3D camp & battle arena.
 *
 * Both coaching (camp) and combat (battle) happen inside the exact same live
 * sunlit 3D clearing — all 6 Finis visible at once, zero blank card grids.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  newDojoRun,
  resolveDojoBattle,
  stepDojo,
  TOTAL_ROUNDS,
  SNACKS,
  MEGA_AT,
  MEGA_POWER,
  MOVES,
  FAVES,
  SNACK_LIST,
  START_COINS,
  giveItem,
  loves,
  recapItems,
  type DojoFrame,
  type DojoOffer,
  type ItemUse,
  type DojoRun,
  type DojoUnit,
} from "../game/dojo";
import { ATTACKS, beatSeconds, FIRE_AT, isEaten, LAND_AT, MEGA_WIND, playbackSpeed, setPlaybackSpeed, shotAt } from "../game/dojo/beats";
import { familyColor, familyEmoji, familyLabel } from "../lib/familyTheme";
import { useDojoBeat } from "../hooks/useDojoBeat";
import { BEATS, FAMILIES, familyMultiplier, whyStrong } from "../game/dojo/matchups";
import { useAccount } from "../state/accountStore";
import { useFiniNames } from "../state/finiNamesStore";
import { useDojoCareer } from "../state/dojoStore";
import { heldCup, TROPHY_COINS } from "../game/dojo/league";
/** Holding a league cup adds a coin to each cup run; a pack head start is spent on the next one. */
const trophyCoins = () => {
  const { league, save } = useDojoCareer.getState();
  const head = league?.headStart ?? 0;
  if (head && league) save({ league: { ...league, headStart: 0 } });
  return (heldCup(league) != null ? TROPHY_COINS : 0) + head;
};
import { useTeamStore } from "../state/teamStore";
import "./dojo.css";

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

/** A fighter's face, name and health, floating in the sky with no box around it. */
function DuelHud({
  side,
  units,
  start,
  lead,
  foe,
  faces,
  spent,
  use,
}: {
  side: "you" | "them";
  units: DojoUnit[];
  start: DojoUnit[];
  lead: number;
  foe: DojoUnit;
  faces: Faces;
  spent: boolean;
  use?: ItemUse;
}) {
  const u = units[lead];
  const max = u.maxHp ?? Math.max(start[lead].hp, u.hp);
  const edge = familyMultiplier(u.family, foe.family);
  const width = `${(u.hp / max) * 100}%`;
  const low = u.hp <= max * 0.3;
  return (
    // Alternating between two copies of the wobble restarts it on every hit.
    <section
      className={`duel is-${side} ${u.hp < max ? `hit-${u.hp % 2}` : ""}`}
      aria-label={`${u.name}: ${u.hp} of ${max} health, ${u.atk} attack`}
    >
      <div className="duel__lead" key={u.tokenId}>
        <Face unit={u} faces={faces} />
        <span className={`duel__atk${edge > 1 ? " is-good" : edge < 1 ? " is-bad" : ""}`}>
          ⚔ {u.atk}
          {edge > 1 ? " ▲" : edge < 1 ? " ▼" : ""}
        </span>
      </div>
      <div className="duel__info">
        <b>
          {u.name}
          {u.held && (
            <span
              className={`duel__item${use?.item === u.held ? " is-now" : spent ? " is-spent" : ""}`}
              role="img"
              aria-label={`${SNACKS[u.held].name}, ${spent ? "used" : "ready"}`}
            >
              {SNACKS[u.held].icon}
            </span>
          )}
        </b>
        <div className={`duel__bar${low ? " is-low" : ""}`} key={u.tokenId}>
          <i className="is-lost" style={{ width }} />
          <i style={{ width }} />
          <span>
            ♥ {u.hp}/{max}
          </span>
        </div>
        <div className="duel__team">
          {units.map((x, i) => i !== lead && <Face key={x.tokenId} unit={x} faces={faces} />)}
          <span
            key={u.tokenId}
            className={`duel__mega${u.sparks >= MEGA_AT ? " is-ready" : ""}`}
            role="img"
            aria-label={u.sparks >= MEGA_AT ? "Mega ready" : `Mega charge ${u.sparks} of ${MEGA_AT}`}
          >
            {u.sparks >= MEGA_AT ? (
              <>
                Mega<span> ready</span>!
              </>
            ) : (
              Array.from({ length: MEGA_AT }, (_, i) => (
                <i key={i} className={i < u.sparks ? "is-lit" : u.sparks === MEGA_AT - 1 ? "is-next" : ""} />
              ))
            )}
          </span>
        </div>
        {use && (
          <div className={`duel__use${use.worked ? "" : " is-dud"}`} key={use.item + use.text}>
            <span>{itemIcon(use.item)}</span> {use.text}
          </div>
        )}
      </div>
    </section>
  );
}

const itemIcon = (id: ItemUse["item"]) =>
  (id in SNACKS ? SNACKS[id as keyof typeof SNACKS] : MOVES[id as keyof typeof MOVES]).icon;

const itemName = (id: ItemUse["item"]) =>
  (id in SNACKS ? SNACKS[id as keyof typeof SNACKS] : MOVES[id as keyof typeof MOVES]).name;

/** One of your three between battles: name, strength, and what they carry. */
function CoachCard({
  unit,
  index,
  rival,
  faces,
  selected,
  onClick,
}: {
  unit: DojoUnit;
  index: number;
  rival: DojoUnit;
  faces: Faces;
  selected: boolean;
  onClick: () => void;
}) {
  const move = MOVES[unit.move];
  const held = unit.held ? SNACKS[unit.held] : null;
  return (
    <button
      type="button"
      className={`coach${selected ? " is-selected" : ""}`}
      style={{ "--family": familyColor(unit.family) } as CSSProperties}
      aria-pressed={selected}
      aria-label={`${unit.name}, ${unit.atk} attack, ${unit.hp} health, ${move.name}${held ? `, holding ${held.name}` : ""}`}
      onClick={onClick}
    >
      <Face unit={unit} faces={faces} />
      <span className="coach__body">
        <strong>
          {index + 1}. {unit.name}
        </strong>
        <span className="coach__stats">
          <span>⚔ {unit.atk}</span> <span>♥ {unit.hp}</span>
        </span>
        <span className="coach__carry">
          {signature(unit).ready(unit, rival, index) && <i>✦</i>}
          <i>{move.icon}</i>
          {held && <i>{held.icon}</i>}
        </span>
      </span>
    </button>
  );
}

/** "Steps in: blocks 1 hit" reads "Blocks 1 hit". */
const plain = (summary: string) => summary.replace(/^Steps in: (.)/, (_, c: string) => c.toUpperCase());
const stars = (u: DojoUnit) => ((u.moveLv ?? 1) > 1 ? ` ${"★".repeat(u.moveLv ?? 1)}` : "");

/** Everything about the Fini you tapped, so the cards themselves can stay short. */
function CoachDetail({ unit, rival, index }: { unit: DojoUnit; rival: DojoUnit; index: number }) {
  const bonds = useDojoCareer((s) => s.bonds[unit.tokenId] ?? 0);
  const talent = signature(unit);
  const move = MOVES[unit.move];
  const held = unit.held ? SNACKS[unit.held] : null;
  return (
    <div className="camp-note is-detail" role="status">
      <b>
        {unit.name} · {bondTitle(bonds)}
      </b>
      <span>
        {move.icon} {move.name}
        {stars(unit)}: {plain(move.summary)}
      </span>
      {held && (
        <span>
          {held.icon} {held.name}: {held.summary}
        </span>
      )}
      <span>
        ✦ {talent.condition}: {talent.effect}
        {talent.ready(unit, rival, index) ? " (ready)" : ""}
      </span>
      <small>Tap another Fini to swap places</small>
    </div>
  );
}

/** What this item would push out, shown before giving so nobody loses one by surprise. */
const replaced = (u: DojoUnit, o: DojoOffer) =>
  o.kind === "move"
    ? u.move !== o.item.id && MOVES[u.move]
    : !!u.held && u.held !== o.item.id && SNACKS[u.held];

type Give = { offer: number; target: number; gain: number };

/** How much each item would change the win chance on each of your three. Null where it can't be given. */
function useGains(run: DojoRun, on: boolean): (number | null)[][] {
  const { team, rival, shop, coins, phase } = run;
  return useMemo(() => {
    if (!on || phase !== "camp") return [];
    const now = oddsOf(team, rival);
    return shop.map((o) =>
      team.map((u, i) => {
        const given = o && coins >= o.item.cost ? giveItem(u, o) : null;
        return given ? oddsOf(team.map((x, k) => (k === i ? given.unit : x)), rival) - now : null;
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, phase, team, rival, shop, coins]);
}
const bestOf = (gains: (number | null)[][]): Give | null =>
  gains
    .flatMap((row, offer) => row.map((gain, target) => ({ offer, target, gain: gain ?? -1 })))
    .reduce<Give | null>((best, g) => (g.gain >= WORTH_IT && g.gain > (best?.gain ?? 0) ? g : best), null);
/** Smaller changes than this are mostly luck in the forecast. */
const WORTH_IT = 4;

/** Every item on one sheet. Tap a face to give: no picking first, no second step. */
function ItemSheet({
  run,
  faces,
  gains,
  give,
  keep,
  refresh,
  undo,
}: {
  run: DojoRun;
  faces: Faces;
  gains: (number | null)[][];
  give: (offer: number, target: number) => void;
  keep: (offer: number) => void;
  refresh: () => void;
  undo: { text: string; act: () => void } | null;
}) {
  return (
    <section className="item-sheet" id="item-sheet" aria-label="Items">
      <header>
        <h2>Tap who gets it</h2>
        {run.team.map((u) => (
          <b key={u.tokenId}>{u.name}</b>
        ))}
      </header>
      {run.shop.map((o, i) => {
        if (!o)
          return (
            <div className="item-row is-done" key={i}>
              Given ✓
            </div>
          );
        const best = bestOf([gains[i] ?? []]);
        const short = run.coins < o.item.cost;
        const fans = run.team.filter((u) => loves(u, o));
        return (
          <div className={`item-row${short ? " is-short" : ""}`} key={i}>
            <button
              type="button"
              className="item-row__keep"
              aria-pressed={o.frozen}
              aria-label={`Keep ${o.item.name} for the next round`}
              title="Keep this one when the items change"
              onClick={() => keep(i)}
            >
              <span>{o.item.icon}</span>
              <small>📌</small>
            </button>
            <div className="item-row__what">
              <strong>{o.item.name}</strong>
              <em>🪙 {o.item.cost}</em>
              <small>
                {plain(o.item.summary)}
                {fans.length > 0 && <b> ♥ {fans.map((u) => u.name).join(", ")}</b>}
              </small>
            </div>
            {run.team.map((u, k) => {
              const given = giveItem(u, o);
              const old = replaced(u, o);
              return (
                <button
                  type="button"
                  key={u.tokenId}
                  className={`item-row__to${best?.target === k ? " is-best" : ""}`}
                  disabled={short || !given}
                  aria-label={`Give ${o.item.name} to ${u.name}${old ? `, replacing ${old.name}` : ""}${best?.target === k ? ", best choice" : ""}`}
                  onClick={() => give(i, k)}
                >
                  <Face unit={u} faces={faces} />
                  {old && given && <i>⇄{old.icon}</i>}
                </button>
              );
            })}
          </div>
        );
      })}
      <footer>
        {undo ? (
          <span role="status">
            {undo.text}
            <button type="button" onClick={undo.act}>
              Undo
            </button>
          </span>
        ) : (
          <small>They use it by themselves. ⇄ swaps out what they have. 📌 keeps an item for next round.</small>
        )}
        <button type="button" className="dojo-btn light" disabled={run.coins < 1} onClick={refresh}>
          New items 🪙 1
        </button>
      </footer>
    </section>
  );
}

/** After a battle: Coach's Grade plus what every item and move actually did. */
function ItemRecap({ battle, faces }: { battle: NonNullable<DojoRun["battle"]>; faces: Faces }) {
  const grade = battle.grade;
  const talents = battle.frames.flatMap((f) => f.talents ?? []).filter((x) => x.side === "you");
  return (
    <section className="recap" aria-label="How your items did">
      <div className="recap__head">
        <h2>How your items did</h2>
        {grade && (
          <div className={`recap__grade is-${grade.letter.toLowerCase()}`}>
            <b>Grade {grade.letter}</b>
            {grade.notes.length > 0 && <span>{grade.notes.join(" · ")}</span>}
          </div>
        )}
      </div>
      <div>
        {recapItems(battle).map(({ unit, rows }) => (
          <article key={unit.tokenId}>
            <Face unit={unit} faces={faces} />
            <div>
              <strong>{unit.name}</strong>
              {talents
                .filter((x) => x.source === unit.tokenId)
                .map((x) => (
                  <p key={x.source} className="is-good">
                    ✦ {x.text}
                  </p>
                ))}
              {rows.map((r) => (
                <p key={r.name} className={r.worked ? "is-good" : ""}>
                  <i>{r.icon}</i> <span>{r.text}</span>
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
        Win three battles before your hearts run out. Draws cost no hearts. Select a teammate to see their
        signature and tap another to swap. A ✦ predicts a matching condition against the displayed rival.
      </p>
      <p>
        <b>Coins:</b> you get {START_COINS} every round, plus a comeback coin or two after a loss. Anything you
        don’t spend is yours to keep.
      </p>
      <p>
        <b>Snacks:</b> each Fini carries one. You choose it before the battle and they use it by themselves at
        the right moment. If they didn’t need it, they keep it for the next round. <b>Moves</b> can level up (
        <b>★1 → ★2 → ★3</b>) when you buy a matching scroll.
      </p>
      <p>
        <b>Escalating shops:</b> Rounds 1–2 stock basics; Rounds 3–4 unlock Chili, Honey & Lucky Charm; From
        round 5 the first slot offers a premium treat unless pinned.
      </p>
      <p>
        <b>Favourites:</b> every family has an item it loves. Give a Fini its favourite and it also gains extra
        health for good.
      </p>
      <ul>
        {SNACK_LIST.map((s) => {
          const fans = FAMILIES.filter((f) => FAVES[f].item === s.id);
          return (
            <li key={s.id} style={{ background: `color-mix(in srgb, ${familyColor(fans[0])} 20%, #fffdf7)` }}>
              <h3>
                {s.icon} {s.name}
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

/** The whole system on one page, with your own families first. */
function MatchupGuide({
  dialog,
  mine,
}: {
  dialog: React.RefObject<HTMLDialogElement>;
  mine: DojoUnit["family"][];
}) {
  const [tab, setTab] = useState<"families" | "items">("families");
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
          <h2 id="matchups-title">{tab === "families" ? "Who beats who?" : "Items and coins"}</h2>
          <button type="button" className="dojo-btn light" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        <div className="matchups__tabs">
          <button type="button" aria-pressed={tab === "families"} onClick={() => setTab("families")}>
            Families
          </button>
          <button type="button" aria-pressed={tab === "items"} onClick={() => setTab("items")}>
            Items and coins
          </button>
        </div>
        {tab === "items" ? (
          <ItemGuide mine={mine} />
        ) : (
          <>
            <p>
              Every family is strong against two others and weak against two. A strong hit does half as much
              damage again.
            </p>
            <p>
              <b>Mega attacks:</b> each attack fills one spark under your Fini’s health. Fill all {MEGA_AT} and
              the next attack is a Mega that hits twice as hard. A shield can still block it, and a Fizzy Pop
              starts you with 2 sparks.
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
      </div>
    </dialog>
  );
}

export function DojoPage() {
  const key = useAccount((s) => [s.id, ...(s.starters ?? [])].join("-"));
  return <Tournament key={key} />;
}
/** Shares a link whose preview is a picture of the score. */
function ShareScore({ score, team }: { score: number; team: DojoRun["team"] }) {
  const [copied, copy] = useState(false);
  async function share() {
    const url = scoreLink(score, team);
    try {
      if (navigator.share) return await navigator.share({ url });
      await navigator.clipboard.writeText(url);
      copy(true);
    } catch {
      /* Share sheet closed, or the clipboard is blocked. */
    }
  }
  return (
    <button type="button" className="dojo-btn light" onClick={share}>
      {copied ? "Link copied ✓" : "Share score"}
    </button>
  );
}
/** Replays the coming fight many times with the team as it stands right now, so
 *  every snack bought, item equipped or swap made shows up as a better or worse
 *  chance. The real fight still uses its own seed: this is a forecast. */
/** Your best bud says something out loud before and after a battle, if they're on the team. */
function BattleBud({ team, moment }: { team: DojoRun["team"]; moment: Moment }) {
  const bud = useBestBud((s) => s.bestBud);
  const text = useMemo(() => line(moment), [moment]);
  if (!bud || !team.some((u) => u.tokenId === bud)) return null;
  return <BudSpeech className="battle-bud" tokenId={bud} text={text} mood={moment === "lost" || moment === "boss" ? "calm" : "happy"} />;
}

const oddsOf = (team: DojoUnit[], rival: DojoUnit[], n = 40) => {
  let won = 0;
  for (let i = 0; i < n; i++) {
    const o = resolveDojoBattle(team, rival, 7919 * (i + 1)).outcome;
    won += o === "you" ? 1 : o === "draw" ? 0.5 : 0;
  }
  return (won / n) * 100;
};

function WinChance({ team, rival }: { team: DojoUnit[]; rival: DojoUnit[] }) {
  const odds = useMemo(() => Math.round(oddsOf(team, rival)), [team, rival]);
  const last = useRef<{ rival: DojoUnit[]; odds: number } | null>(null);
  const [delta, setDelta] = useState(0);
  useEffect(() => {
    const prev = last.current;
    if (prev && prev.rival === rival && prev.odds !== odds) setDelta(odds - prev.odds);
    else if (!prev || prev.rival !== rival) setDelta(0);
    last.current = { rival, odds };
  }, [odds, rival]);
  const mood = odds >= 65 ? "good" : odds >= 40 ? "even" : "bad";
  return (
    <div className={`win-chance win-chance--${mood}`} aria-live="polite">
      <span>Win chance</span>
      <b>{odds}%</b>
      {delta !== 0 && (
        <em key={odds} className={delta > 0 ? "up" : "down"}>
          {delta > 0 ? "▲ +" : "▼ "}
          {delta}%<span className="wide-only"> from that</span>
        </em>
      )}
      <i style={{ width: `${odds}%` }} />
    </div>
  );
}

/** 1× → 2× → 3× battle playback, remembered between visits. Takes effect from the next beat. */
function SpeedButton() {
  const [n, setN] = useState(playbackSpeed());
  return (
    <button
      type="button"
      className="dojo-btn light"
      aria-label={`Battle speed ${n}×`}
      onClick={() => { const next = n === 3 ? 1 : n + 1; setPlaybackSpeed(next); setN(next); }}
    >
      ⏩ {n}×
    </button>
  );
}

function Tournament() {
  const starters = useAccount((s) => s.starters);
  const names = useFiniNames((s) => s.namesByToken);
  const teamName = useTeamStore((s) => s.teamName);
  const { owner, cup, save, recordBattleResult, unsaved, best, resting } = useDojoCareer();
  const [initial] = useState(() => newDojoRun(Math.floor(Math.random() * 2147483647), starters, names));
  const compatible = cup && (!starters || starters.every((id) => cup.team.some((u) => u.tokenId === id)));
  const [practice, practiceWith] = useState<Practice | null>(null);
  const chosen = compatible ? cup : (resting[squadKey(initial)] ?? initial);
  const run = practice?.run ?? chosen;
  useEffect(() => {
    const live = useDojoCareer.getState();
    // A very quick tap can enter a cup before this first save runs; never write over that newer cup.
    if (compatible || owner !== live.owner || cup !== live.cup) return;
    const parked = { ...resting };
    if (cup && (cup.phase === "camp" || cup.phase === "battle")) parked[squadKey(cup)] = cup;
    delete parked[squadKey(chosen)];
    save({ cup: chosen, resting: parked });
  }, [compatible, owner, cup, chosen, resting, save]);
  const setRun = (next: DojoRun) => (practice ? practiceWith({ ...practice, run: next }) : save({ cup: next }));
  // A friend's invite or a puzzle link opens the club over this screen; it must not count as entering a cup.
  const [invited, setInvited] = useState(() => /^#(v1\.|weekly$)/.test(location.hash));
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
  const [paused, pause] = useState(false);
  const [recap, expand] = useState(false);
  const [items, showItems] = useState(false);
  /** The last thing given, until the next change: one tap gives, so one tap must take it back. */
  const [lastGift, setLastGift] = useState<{ text: string; before: DojoRun; after: DojoRun } | null>(null);
  /** Most items given at once this round, so giving, undoing and giving again counts once. */
  const counted = useRef(0);
  function switchMode(next: Practice | null) {
    setSelectedSlot(null);
    setFrameIdx(0);
    pause(false);
    expand(false);
    showItems(false);
    practiceWith(next);
  }
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  // A battle already watched to the end opens on its result after a reload instead of replaying.
  const watchedKey = run.battle ? `fini-dojo-watched:${run.round}:${run.wins}:${run.battle.frames.length}` : "";
  const [frameIdx, setFrameIdx] = useState(() =>
    run.phase === "battle" && run.battle && localStorage.getItem(watchedKey) ? run.battle.frames.length - 1 : 0,
  );
  useEffect(() => {
    if (run.phase === "battle" && run.battle && watchedKey && frameIdx >= run.battle.frames.length - 1)
      localStorage.setItem(watchedKey, "1");
  }, [run.phase, run.battle, frameIdx, watchedKey]);

  useEffect(() => {
    if (paused || run.phase !== "battle" || !run.battle) return;
    if (frameIdx >= run.battle.frames.length - 1) return;
    const { frames } = run.battle;
    const t = setTimeout(
      () => setFrameIdx((i) => Math.min(frames.length - 1, i + 1)),
      (beatSeconds(frames[frameIdx], frameIdx, frames[frameIdx - 1]) * 1000) / playbackSpeed(),
    );
    return () => clearTimeout(t);
  }, [paused, run.phase, run.battle, frameIdx]);

  function startNew() {
    setSelectedSlot(null);
    setFrameIdx(0);
    pause(false);
    expand(false);
    setRun(newDojoRun(Math.floor(Math.random() * 2147483647), starters, names));
  }

  function handleUnitClick(idx: number) {
    if (run.phase !== "camp") return;
    if (selectedSlot === null) {
      setSelectedSlot(idx);
    } else if (selectedSlot === idx) {
      setSelectedSlot(null);
    } else {
      setRun(stepDojo(run, { type: "swap", from: selectedSlot, to: idx }));
      setSelectedSlot(null);
    }
  }

  function give(offerIndex: number, targetIndex: number) {
    const next = stepDojo(run, { type: "buy", offerIndex, targetIndex });
    if (next === run) return;
    setRun(next);
    setSelectedSlot(null);
    const item = run.shop[offerIndex]!.item;
    setLastGift({ text: `${item.icon} ${run.team[targetIndex].name} got ${item.name}`, before: run, after: next });
    const given = next.shop.filter((o) => !o).length;
    if (!practice && given > counted.current) useDaily.getState().bump("camp");
    counted.current = Math.max(counted.current, given);
  }

  function fight() {
    showItems(false);
    setLastGift(null);
    counted.current = 0;
    // A cup battle needs a proper entry (energy paid, gear worn). Friendlies are practice runs.
    if (!practice && !run.entered && run.round === 1) {
      setInvited(false);
      return;
    }
    setSelectedSlot(null);
    setFrameIdx(0);
    setRun(stepDojo(run, { type: "fight" }));
  }

  function advance() {
    if (!run.battle) return;
    if (practice) {
      switchMode(null);
      return;
    }
    const next = stepDojo(run, { type: "continue" });
    recordBattleResult(run, next);
    // Snacks are earned by playing: one per win, and a cup pays a big hamper plus gear.
    const pantry = useEnergy.getState();
    if (run.battle.outcome === "you") {
      pantry.addSnacks(drawSnacks(run.seed * 31 + run.round, 1));
      useDaily.getState().bump("win1");
      useDaily.getState().bump("win2");
    }
    const ids = run.team.map((u) => u.tokenId);
    const rival = run.matched === "boss" ? bossFor(run.tier).unit.name : run.rivalLabel;
    if (next.phase === "won") remember("cup", "🏆", `We won the ${cupFor(run.tier).name} Cup today! I'm keeping the ribbon forever.`, ids);
    else if (run.battle.outcome === "you") remember(run.matched === "boss" ? "boss" : "win", run.matched === "boss" ? "👑" : "⚔️", run.matched === "boss" ? `We beat ${rival}! My paws were shaking but we did it.` : `We beat ${rival} together. I think I'm getting braver.`, ids);
    else remember("loss", "🌧️", `We lost to ${rival}. It's okay. Next time I'll try even harder.`, ids);
    if (next.phase === "won") {
      const prize = cupPrize(run.tier, run.seed);
      pantry.addSnacks(prize.snacks);
      pantry.addGear(prize.gear);
    }
    if (next.phase === "lost") pantry.loseCup(starters ?? []);
    pause(false);
    expand(false);
    setFrameIdx(0);
  }

  const guide = useRef<HTMLDialogElement>(null);
  const campFrame = useMemo<DojoFrame>(
    () => ({ you: run.team, them: run.rival, hits: [], notes: [] }),
    [run.team, run.rival],
  );
  const frame = run.phase === "battle" && run.battle ? run.battle.frames[frameIdx] : campFrame;
  const [faces, setFaces] = useState<Faces>({});
  const onFace = useCallback((id: number, url: string) => setFaces((f) => ({ ...f, [id]: url })), []);
  const fighting = run.phase === "battle";
  const beat = useDojoBeat(frame, run.battle?.frames[frameIdx - 1], !fighting || frameIdx === 0);
  const battleDone = !!run.battle && frameIdx >= run.battle.frames.length - 1;
  const watching = fighting && !battleDone;
  const nextBeat = () => setFrameIdx((i) => Math.min(run.battle!.frames.length - 1, i + 1));
  const score = run.battle ? challengeScore(run.battle) : 0;
  const week = practice?.week;
  useEffect(() => {
    if (week && battleDone && beat.settled && score > (best[week] ?? -1))
      save({ best: { ...best, [week]: score } });
  }, [week, battleDone, beat.settled, score, best, save]);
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
  /** Weekly puzzles and friendlies are for working out alone, so they get no hints. */
  const gains = useGains(run, !practice && !ladder);
  const tip = bestOf(gains);
  const swapped = tip && replaced(run.team[tip.target], run.shop[tip.offer]!);
  // Any other change (a swap, new items) makes the undo out of date.
  const undo = lastGift?.after === run ? lastGift : null;
  const income = run.income;
  const previous = run.battle?.frames[frameIdx - 1];
  const handoff =
    previous && beat.settled && !battleDone
      ? (["you", "them"] as const)
          .flatMap((side) => {
            const outgoing = previous[side].find((u) => u.hp > 0);
            const incoming = frame[side][beat.lead[side]];
            return outgoing && outgoing.tokenId !== incoming.tokenId
              ? [incoming.name + " takes over for " + outgoing.name]
              : [];
          })
          .join(" · ")
      : "";
  const treats = beat.settled && !battleDone ? usesNow.filter(isEaten) : [];
  const statusLine =
    run.phase === "battle" && run.battle
      ? battleDone && beat.settled
        ? (week ? score + " points · " : "") + run.battle.summary
        : frameIdx === 0
          ? `${run.rivalLabel} would like to battle!`
          : treats.length
            ? treats.map((x) => `${x.name} had some ${itemName(x.item)}! ${x.text.replace("Yum! ", "")}`).join(" · ")
          : beat.landed > 0 && !(beat.settled && frame.notes.length)
            ? frame.hits[beat.landed - 1].note
            : opener && !beat.settled
              ? `${opener.name} uses ${first.mega ? "Mega " : ""}${ATTACKS[opener.family].name.replace("!", "")}!`
              : frame.notes.slice(0, 2).join(" · ") || "Ready!"
      : income && run.shop.every(Boolean)
            ? `+${START_COINS} coins${income.comeback ? `, +${income.comeback} for a comeback` : ""}${income.saved ? `, ${income.saved} saved` : ""}`
            : run.matched === "player"
              ? "Scout their lineup, then choose your order"
              : `${teamName} vs ${run.rivalLabel}`;

  if (ladder)
    return (
      <CupLadder
        enter={(tier) =>
          setRun({
            ...(() => {
              const r = newDojoRun(Math.floor(Math.random() * 2147483647), starters, names, tier);
              // Gear from the Pantry is worn into this cup and used up.
              const steps = useAwaken.getState().steps;
              const awoke = r.team.map((u) => { const f = roster.find((x) => x.tokenId === u.tokenId); return f ? awaken(u, f, steps[u.tokenId] ?? 0) : u; });
              const team = applyGear(awoke, useEnergy.getState().takeGearForCup(starters ?? []));
              return { ...r, team, coins: r.coins + trophyCoins() };
            })(),
            entered: true,
          })
        }
      />
    );
  const tournament = cupFor(run.tier);
  if (!practice && run.phase === "camp" && !run.matched && isOnline)
    return (
      <main className="cup-path" role="status">
        <h1>
          {tournament.icon} {tournament.name} Cup
        </h1>
        Finding a team for round {run.round}…
      </main>
    );
  if (run.phase === "won" || run.phase === "lost") {
    return (
      <main className="dojo">
        <div className="dojo-inner" style={{ minHeight: "calc(100dvh - 80px)", justifyContent: "center" }}>
          <section className="dojo-section dojo-finish">
            <div style={{ fontSize: 64 }}>
              {run.phase === "won" ? (run.rewardSouvenir?.emoji ?? "🏆") : "🍵"}
            </div>
            <h1>{run.phase === "won" ? tournament.name + " Champions!" : "Time for a cozy tea nap"}</h1>
            {run.phase === "won" && <b>✦ {tournament.prize} earned</b>}
            {run.phase === "won" && (() => {
              const prize = cupPrize(run.tier, run.seed);
              return (
                <ul className="cup-prize" aria-label="Cup prize">
                  <li><span>⭐</span><b>+{prize.stars}</b><small>Stars</small></li>
                  {prize.gear.map((g) => <li key={g}><span>{GEAR[g].icon}</span><b>{GEAR[g].name}</b><small>New gear</small></li>)}
                  {Object.entries(prize.snacks.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})).map(([k, n]) => (
                    <li key={k}><span>{PANTRY_SNACKS[k as SnackKind].icon}</span><b>{n > 1 ? `${n}× ` : ""}{PANTRY_SNACKS[k as SnackKind].name}</b><small>Snack</small></li>
                  ))}
                </ul>
              );
            })()}
            <p style={{ maxWidth: 420, color: "#475569", fontWeight: 700, margin: 0 }}>
              {run.phase === "won"
                ? `${teamName} earned three wins in ${run.round} rounds and brought home a ${run.rewardSouvenir?.label ?? "Meadow Cup"} for your team room!`
                : `Your guys kept every bit of XP they earned. Rest up, tweak your moves, and challenge the Dojo again!`}
            </p>
            <SnackBag
              compact
              title={run.phase === "won" ? "Treat your champions" : "Your team is worn out: time for snacks"}
              team={run.team.map((u) => ({ tokenId: u.tokenId, name: u.name }))}
            />
            <div
              style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}
            >
              <button type="button" className="dojo-btn" onClick={startNew}>
                Choose next Cup →
              </button>
              <Link to="/start" className="dojo-btn light">
                Back to {teamName}
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className={`dojo-stage-full${fighting ? " is-battle" : ""}`}>
      <Suspense fallback={<div className="dojo-stage-loading">Entering the clearing…</div>}>
        <DojoArena3D
          frame={frame}
          beat={beat}
          onFace={onFace}
          initialYou={run.battle ? run.battle.frames[0].you : run.team}
          initialThem={run.battle ? run.battle.frames[0].them : run.rival}
          frameIdx={run.phase === "battle" ? frameIdx : 0}
          battleDone={fighting && battleDone}
          outcome={run.battle?.outcome ?? "draw"}
          mode={run.phase === "battle" ? "battle" : "camp"}
          selectedSlot={selectedSlot}
          onSelectUnit={handleUnitClick}
        />
      </Suspense>

      <header className="dojo-stage-top">
        <Link to="/start" className="dojo-back" aria-label={`Back to ${teamName}`}>
          ← <span>{teamName}</span>
        </Link>
        {/* Tapping the message moves the battle on; "Next" below does the same for keyboards. */}
        <div
          hidden={recap}
          className={`dojo-stage-caption${watching ? " is-tappable" : ""}`}
          aria-live="polite"
          onClick={watching ? nextBeat : undefined}
        >
          {unsaved ? "Storage unavailable · progress only in memory" : handoff || statusLine}
          {watching && <i aria-hidden="true">▼</i>}
        </div>
        <div className="dojo-hud">
          <StarsChip tone="game" />
          <span className="dojo-pill">
            {practice ? (week ? "Weekly" : "Friendly") : tournament.icon + " " + run.round}
          </span>
          {!practice && (
            <span className="dojo-pill" title={tournament.name + " Cup · three wins"}>
              🏆 {run.wins}/{TOTAL_ROUNDS}
            </span>
          )}
          {!practice && <span className="dojo-pill">{"❤️".repeat(run.hearts) || "💤"}</span>}
          {run.phase === "camp" && <span className="dojo-pill" title="Cup coins: spend them in this cup's shop. They don't carry over.">🪙 {run.coins}<span className="wide-only"> cup coins</span></span>}
          {!practice && run.phase === "camp" && (
            <button
              type="button"
              className="dojo-pill dojo-leave"
              title="Leave this cup and pick again. Your Finis keep all the XP they earned."
              aria-label="Leave cup"
              onClick={() => {
                if (window.confirm(`Leave the ${tournament.name} Cup? Your Finis keep all their XP, but this run's wins won't count toward the trophy.`)) startNew();
              }}
            >
              🏳️<span className="wide-only"> Leave cup</span>
            </button>
          )}
        </div>
      </header>

      {fighting && frameIdx === 0 && <div className="dojo-iris" key={run.round} aria-hidden="true" />}

      {/* Speed lines are saved for Megas and hits that are strong against the rival. */}
      {nextHit && (nextHit.mega || nextHit.multiplier > 1) && (
        <div
          className="dojo-rush"
          key={`${frameIdx}-${beat.landed}`}
          aria-hidden="true"
          style={{ animationDelay: `${nextShotIn + FIRE_AT - 0.1}s` }}
        />
      )}
      {nextHit?.mega && (
        <div
          className="dojo-mega"
          key={`mega-${frameIdx}-${beat.landed}`}
          aria-hidden="true"
          style={{ animationDelay: `${nextShotIn - MEGA_WIND}s` }}
        >
          <span>
            {nextHit.attacker} · Mega ×{MEGA_POWER}
          </span>
        </div>
      )}

      {/* One Fini a side, so their faces and health float at the top. */}
      {fighting ? (
        <>
          <DuelHud
            faces={faces}
            side="them"
            units={beat.shown.them}
            start={run.battle!.frames[0].them}
            lead={beat.lead.them}
            foe={beat.shown.you[beat.lead.you]}
            {...itemOf("them")}
          />
          <DuelHud
            faces={faces}
            side="you"
            units={beat.shown.you}
            start={run.battle!.frames[0].you}
            lead={beat.lead.you}
            foe={beat.shown.them[beat.lead.them]}
            {...itemOf("you")}
          />
        </>
      ) : (
        <section className="duel-rivals" aria-label={`Matchups against ${run.rivalLabel}`}>
          {run.phase === "camp" && <WinChance team={run.team} rival={run.rival} />}
          {!practice && run.phase === "camp" && <BattleBud team={run.team} moment={run.matched === "boss" ? "boss" : "preBattle"} />}
          {!practice && (
            <small className="cup-source">
              {tournament.name} · {run.matched === "boss" ? `👑 Boss: ${bossFor(run.tier).intro}` : run.matched === "player" ? "Player team" : "Practice rival"}
            </small>
          )}
          <div className="duel-rivals__row">
            {run.rival.map((u, i) => {
              // Compare slot by slot, or the Fini you picked up against all three.
              const mine = run.team[selectedSlot ?? i];
              const m = familyMultiplier(mine.family, u.family);
              return (
                <div
                  key={u.tokenId}
                  className={`duel-rival${m > 1 ? " is-good" : m < 1 ? " is-bad" : ""}`}
                  title={whyStrong(mine.family, u.family) ?? whyStrong(u.family, mine.family)}
                >
                  <Face unit={u} faces={faces} />
                  <b>{u.name}</b>
                  <small>
                    {familyEmoji(u.family)} ⚔{u.atk} ♥{u.hp}
                    {u.held ? ` ${SNACKS[u.held].icon}` : ""}
                  </small>
                  <em>
                    <span>{mine.name}</span> {m > 1 ? "▲ strong" : m < 1 ? "▼ weak" : "= even"}
                  </em>
                </div>
              );
            })}
          </div>
          <button type="button" className="duel-rivals__help" onClick={() => guide.current?.showModal()}>
            How it works
          </button>
        </section>
      )}
      <MatchupGuide dialog={guide} mine={run.team.map((u) => u.family)} />

      {recap && fighting && battleDone && beat.settled && <ItemRecap battle={run.battle!} faces={faces} />}

      {fighting ? (
        <div className="dojo-stage-bottom">
          {!practice && battleDone && beat.settled && !recap && (
            <div className="dojo-gains">
              Each friend · +{run.battle?.outcome === "you" ? 30 : run.battle?.outcome === "draw" ? 15 : 10} XP
              · +1 friendship
            </div>
          )}
          {!battleDone && <SpeedButton />}
          {!battleDone && (
            <button className="dojo-btn light" onClick={() => pause(!paused)}>
              {paused ? "Play" : "Pause"}
            </button>
          )}
          {frameIdx > 0 && (
            <button
              className="dojo-btn light"
              onClick={() => {
                pause(true);
                expand(false);
                setFrameIdx(frameIdx - 1);
              }}
            >
              Back
            </button>
          )}
          {battleDone && beat.settled && (
            <button className="dojo-btn light" onClick={() => expand(!recap)}>
              {recap ? "Close" : "Recap"}
            </button>
          )}
          {!practice && battleDone && beat.settled && run.battle && (
            <BattleBud team={run.team} moment={run.battle.outcome === "you" ? "won" : "lost"} />
          )}
          {!battleDone && (
            <button
              type="button"
              className="dojo-btn light"
              aria-label="Skip to the end"
              onClick={() => setFrameIdx(run.battle!.frames.length - 1)}
            >
              Skip
            </button>
          )}
          {week && battleDone && beat.settled && <ShareScore score={score} team={run.team} />}
          {!(battleDone && beat.settled) ? (
            <button
              type="button"
              className="dojo-btn light"
              onClick={nextBeat}
            >
              Next<span className="wide-only"> beat</span> →
            </button>
          ) : (
            <button type="button" className="dojo-btn" onClick={advance}>
              {practice ? "Back to Cup" : run.battle?.outcome === "you" ? "Claim win →" : "Continue →"}
            </button>
          )}
        </div>
      ) : (
        <div className="dojo-camp-dock">
          {items ? (
            <ItemSheet
              run={run}
              faces={faces}
              gains={gains}
              give={give}
              keep={(offerIndex) => setRun(stepDojo(run, { type: "freeze", offerIndex }))}
              refresh={() => {
                counted.current = 0;
                setRun(stepDojo(run, { type: "refresh" }));
              }}
              undo={undo && { text: undo.text, act: () => setRun(undo.before) }}
            />
          ) : (
            <div className="coach-row">
              {run.team.map((u, i) => (
                <CoachCard
                  key={u.tokenId}
                  unit={u}
                  index={i}
                  rival={run.rival[i]}
                  faces={faces}
                  selected={selectedSlot === i}
                  onClick={() => handleUnitClick(i)}
                />
              ))}
            </div>
          )}
          {/* One line of help at a time: the Fini you tapped, or the best thing to do next. */}
          {selectedSlot !== null && !items ? (
            <CoachDetail unit={run.team[selectedSlot]} rival={run.rival[selectedSlot]} index={selectedSlot} />
          ) : (
            <>
              {undo && !items && (
                <div className="camp-note is-undo" role="status">
                  <span>{undo.text}</span>
                  <button type="button" className="dojo-btn light" onClick={() => setRun(undo.before)}>
                    Undo
                  </button>
                </div>
              )}
              {!items && !practice && (
                <div className="camp-note">
                  {tip ? (
                    <>
                      <span>
                        <b>
                          {run.shop[tip.offer]!.item.icon} {run.shop[tip.offer]!.item.name} for {run.team[tip.target].name}?
                        </b>
                        <small>
                          Win chance +{Math.round(tip.gain)}% · 🪙 {run.shop[tip.offer]!.item.cost}
                          {swapped && ` · replaces ${swapped.name}`}
                        </small>
                      </span>
                      <button type="button" className="dojo-btn camp-note__give" onClick={() => give(tip.offer, tip.target)}>
                        Give
                      </button>
                    </>
                  ) : (
                    <span>
                      <b>Your team is ready!</b>
                      {run.coins > 0 && <small>Coins you don’t spend are kept for next round.</small>}
                    </span>
                  )}
                </div>
              )}
            </>
          )}
          <div className="dojo-camp-actions">
            {practice ? (
              <button className="dojo-btn light" onClick={() => switchMode(null)}>
                Back to Cup
              </button>
            ) : (
              <DojoClub cup={run} play={switchMode} />
            )}
            <button
              type="button"
              className="dojo-btn light"
              aria-expanded={items}
              aria-controls="item-sheet"
              onClick={() => {
                setSelectedSlot(null);
                showItems(!items);
              }}
            >
              {items ? "Done" : "🎒 Items"}
            </button>
            <button type="button" className="dojo-btn dojo-fight" onClick={fight}>
              Do battle →
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
