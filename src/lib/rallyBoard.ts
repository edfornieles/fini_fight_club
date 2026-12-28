/** The shared Fini Rally board: signed-in players' best times, fastest first. */
import { useEffect, useState } from "react";
import { isOnline, supabase } from "./supabase";
import { useAccount } from "../state/accountStore";
import { courses, type Track } from "../game/rally/course";
import { trackBook } from "../game/rally/career";
import { drivers } from "../game/rally/records";
import { boardTime } from "../game/rally/race";

export type BoardRow = { token: number; best: number; races: number; wins: number; you: boolean };

/** The quickest time the server believes. It refuses anything under it. */
const FASTEST = 30;
/** What the server has already: the number of races behind each driver's last record sent, by driver and course. */
const sentKey = (owner: string) => `fini.rally.sent.${owner}`;
function sentBy(owner: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(sentKey(owner)) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
let sending: Promise<void> = Promise.resolve();
/** Sends every record the board doesn't have yet: the race just run, those from before they logged in, and any that
 *  were lost with the signal. Only a driver's best without gear, so everyone raced on the same terms. */
export function sendTimes(owner: string): Promise<void> {
  return (sending = sending.then(() => send(owner)).catch(() => {}));
}
async function send(owner: string) {
  if (!isOnline) return;
  const sent = sentBy(owner);
  const due = drivers(owner).flatMap(({ token, career }) =>
    (Object.keys(courses) as Track[]).flatMap((track) => {
      const book = trackBook(career, track), time = boardTime(book);
      return book && time !== null && time >= FASTEST && sent[`${token}.${track}`] !== book.races ? [{ token, track, book, time }] : [];
    }),
  );
  if (!due.length) return;
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== owner) return;
  await Promise.all(
    due.map(async ({ token, track, book, time }) => {
      const { error } = await supabase
        .rpc("rally_submit", { course: track, fini: token, time_s: time, raced: book.races, won: book.wins })
        .abortSignal(AbortSignal.timeout(8000));
      if (!error) sent[`${token}.${track}`] = book.races;
    }),
  );
  try {
    localStorage.setItem(sentKey(owner), JSON.stringify(sent));
  } catch {
    /* They go again next time. The server keeps the best. */
  }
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
  const player = useAccount((s) => (s.email ? s.id : null));
  useEffect(() => {
    if (!isOnline) return;
    let live = true;
    // Their own times first, so they are up there when they look.
    void (player ? sendTimes(player) : Promise.resolve())
      .then(() => supabase.rpc("rally_board", { course: track }).abortSignal(AbortSignal.timeout(8000)))
      .then(({ data, error }) => live && setRows(error ? null : readBoard(data, known)));
    return () => { live = false; };
  }, [track, known, player]);
  return rows;
}
