/** What a player and their Finis share, in the shape saved to their account (table fini_bonds).
 *  Pure merge rules: two devices may both have news, and neither should wipe the other's. */
import { newNames } from "../lib/newNames";

export type BondEntry = { at: number; text: string; icon: string };
export type Care = { care: Record<string, number>; visited: Record<string, string>; lastSeen: number | null };
export type Bond = { care: Care; diary: BondEntry[]; names: Record<string, string> };
export const MAX_DIARY = 60;
export const MAX_NAME = 24;

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const isId = (k: string) => /^\d{1,6}$/.test(k);

/** Never trust the shape of what comes back. */
export function cleanBond(raw: unknown): Bond {
  const row = obj(raw), c = obj(row.care);
  const care: Record<string, number> = {}, visited: Record<string, string> = {}, names: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(c.care))) if (isId(k) && Number.isInteger(v) && (v as number) > 0) care[k] = Math.min(v as number, 100000);
  for (const [k, v] of Object.entries(obj(c.visited))) if (isId(k) && typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v)) visited[k] = v;
  for (const [k, v] of Object.entries(obj(row.names))) if (isId(k) && typeof v === "string" && v.trim()) names[k] = v.trim().slice(0, MAX_NAME);
  const diary = (Array.isArray(row.diary) ? row.diary : [])
    .map(obj)
    .filter((e) => Number.isFinite(e.at) && typeof e.text === "string" && typeof e.icon === "string")
    .map((e) => ({ at: e.at as number, text: newNames(e.text as string).slice(0, 200), icon: (e.icon as string).slice(0, 8) }));
  return { care: { care, visited, lastSeen: Number.isFinite(c.lastSeen) ? (c.lastSeen as number) : null }, diary: sortDiary(diary), names };
}

const sortDiary = (list: BondEntry[]) => {
  const seen = new Set<string>();
  return list
    .filter((e) => !seen.has(e.at + e.text) && seen.add(e.at + e.text))
    .sort((a, b) => b.at - a.at || (a.text < b.text ? -1 : 1))
    .slice(0, MAX_DIARY);
};

/** Care only ever grows, so the larger number wins. Adding would count the same cuddle twice. */
function mergeCare(a: Care, b: Care): Care {
  const care = { ...a.care }, visited = { ...a.visited };
  for (const [k, v] of Object.entries(b.care)) care[k] = Math.max(care[k] ?? 0, v);
  for (const [k, v] of Object.entries(b.visited)) if (!visited[k] || v > visited[k]) visited[k] = v;
  return { care, visited, lastSeen: a.lastSeen === null ? b.lastSeen : b.lastSeen === null ? a.lastSeen : Math.max(a.lastSeen, b.lastSeen) };
}

/** `base` is what this device last agreed with the account, or null the first time.
 *  A name changed here since then wins. Otherwise the account's name does.
 *  Names are kept per device, not per account, so only Finis this player owns are read from it. */
export function mergeNames(local: Record<string, string>, remote: Record<string, string>, base: Record<string, string> | null, owned: string[]) {
  const out = { ...remote };
  for (const id of owned) {
    const here = local[id] ?? "", there = remote[id] ?? "";
    const name = base === null ? there || here : here !== (base[id] ?? "") ? here : there;
    if (name) out[id] = name;
    else delete out[id];
  }
  return out;
}

export function mergeBond(local: Bond, remote: Bond, base: Record<string, string> | null, owned: string[]): Bond {
  return {
    care: mergeCare(local.care, remote.care),
    diary: sortDiary([...local.diary, ...remote.diary]),
    names: mergeNames(local.names, remote.names, base, owned),
  };
}

/** Same content, whatever order the keys are in (Postgres reorders jsonb keys). */
export function sameBond(a: Bond, b: Bond) {
  const flat = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(flat) : v && typeof v === "object" ? Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, flat(x)]) : v;
  return JSON.stringify(flat(a)) === JSON.stringify(flat(b));
}
