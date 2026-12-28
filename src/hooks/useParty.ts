import { useEffect, useRef, useState } from "react";
import { type PartyKind, type PartyPlay, Player, type Thumb } from "../game/party/party";
import type { Live } from "../components/party/PartyScene";
import { playAlong } from "../lib/danceMusic";
import { landSound } from "../lib/packSound";
import type { Port } from "../live/useTable";

/** To choose who plays. */
export const CHOOSE_TIME = 25;

/** Runs one small game against whoever is on the other side. */
export function useParty(port: Port<PartyPlay>, kind: PartyKind) {
  const live = useRef<Live>({ game: null }), thumb = useRef<Thumb>({ hold: false, tap: false }), now = useRef(port);
  now.current = port;
  live.current.theirs = port.theirs;
  const [, draw] = useState(0), [left, setLeft] = useState(CHOOSE_TIME);
  const { mine, theirs, here } = port, both = mine.ready && !!theirs?.ready;
  const choosing = here && !!theirs && !mine.ready;
  useEffect(() => {
    if (!choosing) return;
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [choosing]);
  useEffect(() => {
    if (!left) now.current.say({ ready: true });
  }, [left]);
  useEffect(() => {
    if (!both) return;
    const { code, round, first, mine } = now.current;
    const game = (live.current.game = new Player(kind, code, round, first, mine));
    let id = 0, drawn = 0, count = 9;
    const step = () => {
      id = requestAnimationFrame(step);
      const t = performance.now() / 1000, p = now.current, had = game.winner;
      if (game.tick(t, p.theirs, p.here, thumb.current)) p.say(game.mine);
      thumb.current = { hold: thumb.current.hold, tap: false };
      if (kind === "dance") playAlong(game);
      if (Math.ceil(-game.t) < count && game.t < 0) { count = Math.ceil(-game.t); landSound(); }
      if (game.winner && !had) p.finish(game.winner);
      if (t - drawn > 0.08 || game.winner !== had) { drawn = t; draw((n) => n + 1); }
      if (game.winner) cancelAnimationFrame(id);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [both, kind]);
  return {
    live, thumb, left, both,
    game: both ? live.current.game : null,
    pick: (who: number) => port.say({ who }),
    ready: (auto: boolean) => port.say({ ready: true, auto }),
  };
}
