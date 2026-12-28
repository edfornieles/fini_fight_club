/** Statues, Hot chestnut and Bluff berries: one thumb, about a minute, against a friend or three Finiboos on their own. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ItemIcon } from "../components/ItemIcon";
import { LiveScore } from "../components/versus/LiveScore";
import { CHESTNUTS, gathered, LEAST } from "../game/party/chestnut";
import { COUNT, PARTY, type PartyKind, type PartyPlay, type Player, suits } from "../game/party/party";
import { TIME } from "../game/party/statues";
import { roster } from "../game/run/roster";
import { useNarrow } from "../hooks/useNarrow";
import { useParty } from "../hooks/useParty";
import { rarityForFini } from "../lib/packRarity";
import { burstSound } from "../lib/packSound";
import type { Port } from "../live/useTable";
import { displayFiniName } from "../state/finiNamesStore";
import { STATS, statsOf } from "../world/cards";
import "../styles/finiboo.css";
import "./battle.css";
import "../components/party/party.css";

const PartyScene = lazy(() => import("../components/party/PartyScene"));
const LIGHT = { statues: "dusk", chestnut: "dusk", berries: "golden" } as const;
const find = (id: number) => roster.find((f) => f.tokenId === id)!;
const SIDES = ["Left", "Middle", "Right"];

export function PartyPage({ port, kind }: { port: Port<PartyPlay>; kind: PartyKind }) {
  const narrow = useNarrow(), { live, thumb, left, both, game, pick, ready } = useParty(port, kind);
  const { mine, theirs, here, solo } = port, over = !!game?.winner, playing = both && !over && !!game;
  const them = theirs?.who ?? port.faces?.[0] ?? 1083, name = displayFiniName(find(mine.who)), auto = !!mine.auto;
  const popped = kind === "chestnut" && !!game?.toss.popped;
  useEffect(() => {
    if (popped) burstSound();
  }, [popped]);
  // A thumb still down when the page is left behind must not keep going.
  useEffect(() => {
    const off = () => { thumb.current = { hold: false, tap: false }; };
    window.addEventListener("blur", off);
    document.addEventListener("visibilitychange", off);
    return () => {
      window.removeEventListener("blur", off);
      document.removeEventListener("visibilitychange", off);
    };
  }, [thumb]);
  const says = playing ? wordsFor(game, theirs, auto ? name : null) : { text: "" };
  return (
    <main className={`fight party is-${kind}${playing ? " is-playing" : ""}`} data-phase={LIGHT[kind]}>
      <Suspense fallback={null}>
        <PartyScene kind={kind} live={live} you={mine.who} them={them} narrow={narrow} />
      </Suspense>
      <header className="fight-top">
        <LiveScore score={port.score} solo={solo} />
        {playing && kind === "statues" && <span className="fight-chip party-clock">{Math.max(0, Math.ceil(TIME - Math.max(0, game.t)))}</span>}
        {playing && kind === "chestnut" && (
          <ol className="fight-path" aria-label={`Chestnut ${game.n + 1} of ${CHESTNUTS}`}>
            {Array.from({ length: CHESTNUTS }, (_, i) => <li key={i} className={i < game.n ? "is-done" : i === game.n ? "is-now" : ""} />)}
          </ol>
        )}
        {playing && kind === "berries" && game.stage !== "show" && game.t > 0 && <span className="fight-chip party-clock">{Math.ceil(game.left)}</span>}
      </header>
      {!both && (
        <div className="fight-title">
          <h1>{PARTY[kind].name}</h1>
          <p>{!here ? "Your friend's connection dropped. Hold on a moment." : mine.ready ? "You're ready. They're still choosing." : left <= 10 ? `${left} seconds left.` : PARTY[kind].goal}</p>
        </div>
      )}
      {playing && game.t < 0 && (
        <div className="fight-title is-big party-count" key={Math.ceil(-game.t)}>
          <h1>{Math.min(COUNT, Math.ceil(-game.t))}</h1>
        </div>
      )}
      {playing && game.t >= 0 && (
        <p className={`party-says${says.now ? " is-now" : ""}`} role="status">
          {says.text}
          {kind !== "statues" && game.score.some(Boolean) && <small>You {game.score[0]}, them {game.score[1]}</small>}
        </p>
      )}
      {over && (
        <div className="fight-title is-big" role="status">
          <h1>{game.winner === "you" ? "You won!" : game.winner === "them" ? "They won" : "A draw"}</h1>
          <p>{port.keen ? "Your friend is ready for the next one." : here ? endOf(game, theirs) : "Your friend has gone."}</p>
        </div>
      )}
      <div className="fight-foot">
        {!both && (
          <>
            <div className="coach-row" role="group" aria-label="Who plays">
              {port.own.map((id) => {
                const f = find(id), stats = statsOf(f, rarityForFini(f).id);
                return (
                  <button key={id} type="button" className={`coach${mine.who === id ? " is-selected" : ""}`} aria-pressed={mine.who === id} disabled={mine.ready} onClick={() => pick(id)}>
                    <strong>{displayFiniName(f)}</strong>
                    {STATS.filter((s) => s in PARTY[kind].asks).map((s) => <small key={s}>{s[0].toUpperCase() + s.slice(1)} {stats[s]}</small>)}
                  </button>
                );
              })}
            </div>
            <div className="fight-go">
              <button type="button" className="fb-button fb-button--light" disabled={mine.ready} onClick={() => ready(true)}>
                Watch {name}
              </button>
              <button type="button" className="fb-button is-star" disabled={mine.ready} onClick={() => ready(false)}>
                Play
              </button>
            </div>
            <p className="party-hint">If you watch, {name} plays with its own {suits(kind)}.</p>
          </>
        )}
        {playing && !auto && game.t >= 0 && <Control game={game} thumb={thumb} />}
        {over && (
          <button type="button" className="fb-button is-star" onClick={port.next}>
            Next
          </button>
        )}
        {!playing && (
          <button type="button" className="fight-link" onClick={port.leave}>
            {solo ? "All games" : "Leave"}
          </button>
        )}
        {playing && auto && <p className="party-hint">{name} is playing by itself.</p>}
      </div>
    </main>
  );
}

/** One line for what matters right now. */
function wordsFor(game: Player, theirs: PartyPlay | undefined, alone: string | null): { text: string; now?: boolean } {
  if (game.kind === "statues") {
    const look = game.look(), { caught, held } = game.creeper;
    if (caught && game.t < held) return { text: "She saw you. Stone!", now: true };
    if (look === "awake") return { text: "Don't move.", now: true };
    if (look === "stirring") return { text: "She's turning…", now: true };
    return { text: `Creep! ${Math.floor(game.creeper.far)} of 100 steps` };
  }
  if (game.kind === "chestnut") {
    const { mine, popped, held } = game.toss;
    if (popped) return { text: mine ? `Pop! You lose ${gathered(held[0])}.` : `Pop! They lose ${gathered(held[1])}. You keep ${gathered(held[0])}.`, now: true };
    return mine ? { text: `+${game.holding}`, now: true } : { text: game.holding ? `They have it. You get ${game.holding} if it pops now.` : "They have it." };
  }
  const r = game.round, me = game.mine.rounds?.[r] ?? {}, they = theirs?.rounds?.[r] ?? {};
  if (game.stage === "show") {
    const you = me.pick === they.sour, them = they.pick === me.sour;
    return { text: you && them ? "You both got the sour one." : you ? "Sour! They fooled you." : them ? "Yours was sweet. Theirs wasn't!" : "Sweet, both of them.", now: true };
  }
  if (alone) return { text: game.stage === "hide" ? `${alone} is up to something.` : `${alone} is choosing.` };
  if (game.stage === "hide") return { text: me.wave !== undefined ? "They're still hiding theirs." : game.sour === undefined ? "Turn one sour for them." : "Now wave at one. It can be a lie." };
  return { text: me.pick === undefined ? "They waved at that one. Pick a berry." : "They're still picking." };
}
function endOf(game: Player, theirs?: PartyPlay): string {
  if (game.kind !== "statues") return `${game.score[0]} to ${game.score[1]}`;
  const a = game.mine.creep, b = theirs?.creep;
  if (a?.done && game.winner === "you") return `You tapped her back in ${a.done.toFixed(1)} seconds.`;
  if (b?.done && game.winner === "them") return `They tapped her back in ${b.done.toFixed(1)} seconds.`;
  return `${Math.floor(a?.far ?? 0)} steps to ${Math.floor(b?.far ?? 0)}`;
}

function Control({ game, thumb }: { game: Player; thumb: ReturnType<typeof useParty>["thumb"] }) {
  const [down, press] = useState(false), pad = useRef<HTMLButtonElement>(null);
  const hold = (on: boolean) => {
    thumb.current.hold = on;
    press(on);
  };
  useEffect(() => {
    // The space bar does the same as a thumb, wherever you last clicked.
    const main = (e: KeyboardEvent) => e.code === "Space" && !(e.target instanceof HTMLButtonElement && e.target !== pad.current);
    const on = (e: KeyboardEvent) => {
      if (!main(e) || game.kind === "berries") return;
      e.preventDefault();
      if (!e.repeat) (game.kind === "statues" ? hold(true) : (thumb.current.tap = true));
    };
    const off = (e: KeyboardEvent) => e.code === "Space" && game.kind === "statues" && hold(false);
    window.addEventListener("keydown", on);
    window.addEventListener("keyup", off);
    return () => {
      window.removeEventListener("keydown", on);
      window.removeEventListener("keyup", off);
      thumb.current.hold = false;
    };
  }, [game, thumb]); // eslint-disable-line react-hooks/exhaustive-deps
  if (game.kind === "statues")
    return (
      <button
        ref={pad}
        type="button"
        className={`party-pad${down ? " is-down" : ""}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true); }}
        onPointerUp={() => hold(false)}
        onPointerCancel={() => hold(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        Hold to creep
      </button>
    );
  if (game.kind === "chestnut") {
    const mine = game.toss.mine && !game.toss.popped;
    return (
      <button ref={pad} type="button" className="party-pad" disabled={!mine || game.turn < LEAST} onPointerDown={() => { thumb.current.tap = true; }}>
        Pass it
      </button>
    );
  }
  const r = game.mine.rounds?.[game.round] ?? {}, open = (game.stage === "hide" && r.wave === undefined) || (game.stage === "pick" && r.pick === undefined);
  const lit = game.stage === "hide" ? (r.wave ?? undefined) : r.pick;
  return (
    <div className="party-berries" role="group" aria-label="Berries">
      {SIDES.map((side, i) => (
        <button
          key={side}
          type="button"
          aria-label={`${side} berry`}
          aria-pressed={lit === i}
          disabled={!open}
          className={game.stage === "hide" && game.sour === i ? "is-sour" : ""}
          onClick={() => { thumb.current.berry = i; requestAnimationFrame(() => requestAnimationFrame(() => { thumb.current.berry = undefined; })); }}
        >
          <ItemIcon id="berry" />
        </button>
      ))}
    </div>
  );
}
