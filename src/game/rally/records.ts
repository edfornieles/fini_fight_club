import { trackBook, type Career } from "./career";
import { boardTime } from "./race";

import type { Track } from "./course";
export const recordKey = (owner: string, id: number) => `fini.rally.v1.${owner}.${id}`;

export function readRecord(key: string): Career | null {
  try {
    const row = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      !row ||
      !Number.isFinite(row.best) ||
      row.best <= 0 ||
      !Number.isInteger(row.races) ||
      row.races < 1 ||
      !Number.isInteger(row.place) ||
      row.place < 1 ||
      row.place > 5 ||
      !Number.isInteger(row.wins) ||
      row.wins < 0 ||
      row.wins > row.races
    )
      return null;
    // Salvage the medal and time even if a replay was interrupted or malformed.
    if (row.cups) {
      const valid: NonNullable<Career["cups"]> = {};
      for (const [key, cup] of Object.entries(row.cups as NonNullable<Career["cups"]>)) {
        if (
          !cup ||
          !Number.isFinite(cup.time) ||
          cup.time <= 0 ||
          !Number.isInteger(cup.place) ||
          cup.place < 1 ||
          cup.place > 5
        )
          continue;
        if (
          !Number.isInteger(cup.seed) ||
          !Array.isArray(cup.trace) ||
          !cup.trace.every(
            (p, i) =>
              Array.isArray(p) &&
              p.length === 4 &&
              p.every(Number.isFinite) &&
              (!i || p[0] > cup.trace[i - 1][0]),
          )
        )
          cup.trace = [];
        valid[Number(key)] = cup;
      }
      row.cups = valid;
    }
    return row;
  } catch {
    return null;
  }
}
/** Everything this player's drivers have done, including any not on the team now. */
export function drivers(owner: string): { token: number; career: Career }[] {
  const start = recordKey(owner, 0).slice(0, -1), keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i) ?? "");
  } catch { /* blocked */ }
  return keys
    .filter((k) => k.startsWith(start))
    .flatMap((k) => {
      const career = readRecord(k);
      return career ? [{ token: Number(k.slice(start.length)), career }] : [];
    });
}
export const careers = (owner: string) => drivers(owner).map((d) => d.career);
/** How many races they have finished, whoever drove. Paint and harder races open with this. */
export const raced = (owner: string) => careers(owner).reduce((n, c) => n + c.races, 0);
/** The leaderboard for the drivers on this device. Times raced in gear stay off it, as they do on the shared one. */
export function standings<T extends { tokenId: number }>(owner: string, drivers: T[], track?: Track) {
  return drivers
    .flatMap((f) => {
      const record = readRecord(recordKey(owner, f.tokenId));
      const book: Career | null = track ? trackBook(record, track) : record;
      const best = boardTime(book);
      return book && best !== null ? [{ f, book: { ...book, best } }] : [];
    })
    .sort((a, b) => a.book.best - b.book.best || b.book.wins - a.book.wins || a.f.tokenId - b.f.tokenId);
}
