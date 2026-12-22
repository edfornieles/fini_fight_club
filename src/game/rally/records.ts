import type { Career } from "./career";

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
    return row;
  } catch {
    return null;
  }
}
export function standings<T extends { tokenId: number }>(owner: string, drivers: T[]) {
  return drivers
    .flatMap((f) => {
      const book = readRecord(recordKey(owner, f.tokenId));
      return book ? [{ f, book }] : [];
    })
    .sort((a, b) => a.book.best - b.book.best || b.book.wins - a.book.wins || a.f.tokenId - b.f.tokenId);
}
