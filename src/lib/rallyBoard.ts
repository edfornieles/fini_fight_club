/** The shared Fini Rally board: signed-in players' best times, fastest first. */
import { useEffect, useState } from "react";
import { isOnline, supabase } from "./supabase";
import type { Track } from "../game/rally/course";
import { boardTime, type RecordBook } from "../game/rally/race";

export type BoardRow = { token: number; best: number; races: number; wins: number; you: boolean };

/** Sends a driver's record after a race: their best without gear, so everyone on the board raced on the same terms. Quietly does nothing offline or signed out. */
export async function submitRally(track: Track, token: number, book: RecordBook | null) {
  const time = boardTime(book);
  if (!book || time === null) return;
  if (!isOnline) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  await supabase.rpc("rally_submit", { course: track, fini: token, time_s: time, raced: book.races, won: book.wins });
}

export function readBoard(data: unknown, known: Set<number>): BoardRow[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (r): r is BoardRow =>
      r && known.has(r.token) && Number.isFinite(r.best) && r.best > 0 && Number.isInteger(r.races) && Number.isInteger(r.wins),
  );
}

export function useRallyBoard(track: Track, known: Set<number>) {
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  useEffect(() => {
    if (!isOnline) return;
    let live = true;
    supabase
      .rpc("rally_board", { course: track })
      .abortSignal(AbortSignal.timeout(8000))
      .then(({ data, error }) => live && setRows(error ? null : readBoard(data, known)));
    return () => { live = false; };
  }, [track, known]);
  return rows;
}
