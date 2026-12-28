import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { openLine } from "./line";
import { Robot } from "./robot";
import { newCode, Room, type RoomView } from "./room";
import { begin, emptyTable, follow, giveWay, heardOf, isTable, kindOf, moveOn, onward, setOver, settle, type Plan, type Table } from "./table";

/** What a game gets to work with: its own state here and there, and nothing about the room around it. */
export type Port<P> = {
  mine: P;
  /** Nothing if they are not in this game with you, before or after it. */
  theirs?: P;
  here: boolean;
  first: boolean;
  /** Same on both phones and new each round, for anything that is dealt. */
  code: string;
  round: number;
  /** The Finiboos you brought. */
  own: number[];
  /** And theirs. */
  faces?: number[];
  waves: number;
  say: (play: Partial<P>) => void;
  wave: () => void;
  /** Tells the table who won. Only counts once a round. */
  finish: (winner: "you" | "them" | "draw") => void;
  /** For after the game. */
  next: () => void;
  leave: () => void;
  score: [number, number];
  /** Against Finiboos on their own, not a friend. */
  solo: boolean;
  /** They are waiting for you to press Next. */
  keen: boolean;
};

const keyFor = (code: string) => "fini-table:" + code;
export function keep(code: string, what: string, value?: unknown) {
  try {
    if (value === undefined) return JSON.parse(sessionStorage.getItem(`${keyFor(code)}:${what}`)!);
    sessionStorage.setItem(`${keyFor(code)}:${what}`, JSON.stringify(value));
  } catch {
    return null; // Storage is off: a reload starts again.
  }
}
export function forget(code: string) {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(keyFor(code))) sessionStorage.removeItem(k);
  } catch {
    /* Nothing was kept. */
  }
}
/** A phone may drop a page while you are in your messages sending the link. Coming back carries on. */
function load(code: string, faces: number[]): { who: string; play: Table } {
  const kept = keep(code, "table");
  return typeof kept?.who === "string" && isTable(kept.play) ? kept : { who: newCode(), play: emptyTable(faces) };
}
const nothing = () => () => {};

/** Sits you down at a table for two. With `solo`, three Finiboos take the other side and play by themselves. */
export function useTable(code: string, faces: number[], leave: () => void, solo = false) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const start = useMemo(() => load(code, faces), [code]);
  const [room, open] = useState<Room<Table> | null>(null);
  useEffect(() => {
    // Read again: React may set this up twice, and the first go may have said something already.
    const robot = solo ? new Robot(code, start.play.faces) : null;
    const next = new Room<Table>(code, robot?.line ?? openLine, { who: start.who, play: load(code, start.play.faces).play }, isTable);
    open(next);
    const gone = () => next.leave(), back = () => next.back();
    window.addEventListener("pagehide", gone);
    window.addEventListener("pageshow", back);
    return () => {
      window.removeEventListener("pagehide", gone);
      window.removeEventListener("pageshow", back);
      next.close();
      robot?.close();
      open(null);
    };
  }, [code, start, solo]);
  const heard = useSyncExternalStore(room?.subscribe ?? nothing, () => room?.view ?? null);
  const view: RoomView<Table> = heard ?? { connected: false, mine: start.play, here: false, full: false, waves: 0, first: true };
  const { mine, theirs, here } = view;
  useEffect(() => {
    if (heard) keep(code, "table", { who: start.who, play: heard.mine });
  }, [code, start, heard]);
  // The set stays on screen until you have seen how its last game ended.
  const [seen, see] = useState(() => Number(keep(code, "seen") ?? 0));
  const over = setOver(mine), between = !mine.round || (over && seen === mine.round), first = view.first;
  useEffect(() => {
    if (!room || !here) return;
    const next = between ? follow(mine, theirs) : giveWay(mine, theirs, first);
    if (next) room.say(moveOn(mine, next));
  }, [room, here, between, first, mine, theirs]);

  const kind = mine.plan && !between ? kindOf(code, mine.plan, mine.round) : null;
  const next = () => {
    const now = room?.view.mine;
    if (!room || !now || now.settled !== now.round) return;
    if (!setOver(now)) return room.say(moveOn(now, onward(now)));
    keep(code, "seen", now.round);
    see(now.round);
  };
  const leaveNow = () => {
    forget(code);
    leave();
  };
  /** `fresh` is how the game begins. It is said out loud as soon as the game is on screen. */
  const port = <K extends "battle" | "race" | "party">(k: K, fresh: () => NonNullable<Table[K]>): Port<NonNullable<Table[K]>> => {
    type P = NonNullable<Table[K]>;
    return {
      mine: (mine[k] as P | undefined) ?? fresh(),
      theirs: heardOf(theirs, mine.round)?.[k] as P | undefined,
      here,
      first: view.first,
      code,
      round: mine.round,
      own: mine.faces,
      faces: theirs?.faces,
      waves: view.waves,
      say: (play) => room?.say({ [k]: { ...((room.view.mine[k] as P | undefined) ?? fresh()), ...play } } as Partial<Table>),
      wave: () => room?.wave(),
      finish: (winner) => {
        const now = room && settle(room.view.mine, winner);
        if (now && now.settled) room.say(now);
      },
      next,
      leave: leaveNow,
      score: mine.score,
      solo,
      keen: here && (theirs?.round ?? 0) > mine.round,
    };
  };
  /** Until `open`, nothing said would be heard. `kind` is the game to show, or nothing between sets. */
  return { ...view, open: !!heard, kind, port, leave: leaveNow, begin: (plan: Plan) => room?.say(moveOn(mine, begin(plan, mine.round + 1))) };
}
