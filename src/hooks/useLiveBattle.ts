import { useEffect, useMemo, useRef, useState } from "react";
import type { BigMove, DojoBattleResult, DojoRun } from "../game/dojo";
import { setSteady } from "../game/dojo/beats";
import { liveBattle, liveCamp, liveFight, liveNext, liveUnit, mayShow, rowsOf, type Bout, type LivePlay, type LiveRow } from "../game/dojo/live";
import { keep, type Port } from "../live/useTable";

const luck = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
/** Long enough to think, short enough that nobody waits for ever. */
export const LINE_UP_TIME = 45;

/** A battle with a friend who is there now. One round: the next begins afresh. `faces` are your three. */
export function useLiveBattle(port: Port<LivePlay> | undefined, faces: number[]) {
  const slot = port ? "battle" + port.round : "";
  const [start] = useState(() => port && (keep(port.code, slot) as { rows: LiveRow[]; bout: Bout | null } | null));
  const [rows, setRows] = useState<LiveRow[]>(start?.rows ?? faces.map((id) => [id, null]));
  const [bout, setBout] = useState<Bout | null>(start?.bout ?? null);
  const live = !!port, code = port?.code ?? "", round = port?.round ?? 0;

  useEffect(() => {
    if (!live) return;
    setSteady(true);
    return () => setSteady(false);
  }, [live]);
  useEffect(() => {
    if (!port) return;
    const next = liveNext({ ...port, bout }, rows, luck);
    if (next.bout) setBout(next.bout);
    if (next.say) port.say(next.say);
  });
  useEffect(() => {
    if (live) keep(code, slot, { rows, bout });
  }, [live, code, slot, rows, bout]);

  // The clock starts once you are both looking at your three.
  const ready = !!port?.mine.ready, facing = live && port.here && !!port.theirs && !bout;
  const [left, setLeft] = useState(LINE_UP_TIME);
  useEffect(() => {
    if (!facing || ready) return;
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [facing, ready]);
  const say = useRef(port?.say);
  say.current = port?.say;
  useEffect(() => {
    if (!left) say.current?.({ ready: true });
  }, [left]);

  // Whatever is the same as before stays the very same, so the screen carries on without a hitch when a move comes in.
  const before = useRef<DojoBattleResult>();
  const battle = useMemo(() => {
    if (!bout) return (before.current = undefined);
    const next = liveBattle(bout), old = before.current?.frames ?? [];
    return (before.current = { ...next, frames: next.frames.map((f, i) => (old[i] && JSON.stringify(old[i]) === JSON.stringify(f) ? old[i] : f)) });
  }, [bout]);
  const camp = useMemo(() => liveCamp(code, round, rows), [code, round, rows]);
  const their = port?.here && port.faces ? port.faces.join() : "";
  const run = useMemo<DojoRun>(
    () => (bout && battle ? liveFight(camp, bout, battle) : { ...camp, rival: their ? their.split(",").map((id) => liveUnit(Number(id))) : [] }),
    [camp, bout, battle, their],
  );

  if (!port) return null;
  const { mine, theirs } = port;
  return {
    ...port,
    run,
    bout,
    left,
    /** Both have done all they can to this battle. */
    spent: !!bout?.move && (!!bout.theirMove || !!mine.alone),
    lineUp: (next: DojoRun) => void (!mine.ready && setRows(rowsOf(next.team))),
    /** You can think again until they are ready as well. */
    ready: (on: boolean) => void ((on || !theirs?.ready) && port.say({ ready: on })),
    move(kind: BigMove["kind"], shown: number) {
      if (!bout || bout.move) return;
      const move = { kind, after: Math.max(shown, mine.at) };
      setBout({ ...bout, move });
      port.say({ move });
    },
    /** This phone has finished what comes before `at`. */
    reach: (at: number) => void (at > mine.at && port.say({ at })),
    mayShow: (at: number) => mayShow(at, port),
  };
}
export type LiveBattle = NonNullable<ReturnType<typeof useLiveBattle>>;
