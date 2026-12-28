import { useCallback, useEffect, useRef, useState } from "react";
import { duelTrack, duelWinner, hearFriend, newDuel, TELL, tellSpot, tellUses, type RacePlay } from "../game/rally/duel";
import type { Race } from "../game/rally/race";
import { numberFrom } from "../live/room";
import type { Port } from "../live/useTable";

/** To choose who drives. */
export const PICK_TIME = 25;
/** Once one of you is home, the other has this long to follow. */
export const LAST_CALL = 30;

/** Racing a friend who is there now. Nothing without one. */
export function useDuel(port: Port<RacePlay> | undefined, race: Race) {
  const say = useRef(port?.say);
  say.current = port?.say;
  const told = useRef(0), began = useRef(0);
  const mine = port?.mine, theirs = port?.theirs, here = !!port?.here;
  const on = !!port, round = port?.round;
  useEffect(() => {
    // The page is drawn a few times a second for this; the kart itself is moved straight away.
    if (on && theirs && race.friend) hearFriend(race, theirs);
  }, [on, race, theirs]);

  const both = !!mine?.ready && !!theirs?.ready && here;
  const waiting = on && here && !!theirs && !mine?.ready;
  const late = on && theirs?.done !== undefined && theirs.done > 0 && mine?.done === undefined && !!mine?.at;
  const [left, setLeft] = useState(PICK_TIME), [call, setCall] = useState(LAST_CALL);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  useEffect(() => {
    if (!left) say.current?.({ ready: true });
  }, [left]);
  useEffect(() => {
    if (!late) return;
    const t = setInterval(() => setCall((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [late]);

  const winner = !port || mine?.done === undefined ? null : theirs?.done !== undefined ? duelWinner(mine.done, theirs.done) : here ? null : mine.done ? ("you" as const) : ("draw" as const);
  const finish = useRef(port?.finish);
  finish.current = port?.finish;
  useEffect(() => {
    if (winner) finish.current?.(winner);
  }, [winner, round]);

  const start = useCallback(() => {
    const { code, round: n, first } = port!;
    Object.assign(race, newDuel(numberFrom(`${code}-${n}-race`), duelTrack(code, n), first));
  }, [port, race]);
  if (!port) return null;
  return {
    ...port,
    /** Both are ready: off you go. */
    both,
    left,
    /** Seconds left to finish in, once they have. */
    call: late ? call : null,
    winner,
    start,
    /** The lights have gone out. */
    go: () => {
      began.current = performance.now();
      told.current = 0;
    },
    tick() {
      if (race.elapsed - told.current < TELL) return;
      told.current = race.elapsed;
      port.say({ at: tellSpot(race), uses: tellUses(race) });
    },
    /** Over the line. Time spent looking at something else counts too, so it can't be used to stop the clock. */
    home() {
      const real = (performance.now() - began.current) / 1000;
      const time = real - race.elapsed > 0.4 ? real : race.elapsed;
      port.say({ at: tellSpot(race), uses: tellUses(race), done: Math.round(time * 1000) / 1000 });
    },
    out: () => port.say({ done: 0 }),
    pick: (driver: number) => port.say({ driver }),
    ready: () => port.say({ ready: true }),
  };
}
export type Duel = NonNullable<ReturnType<typeof useDuel>>;
