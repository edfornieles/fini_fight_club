/**
 * Weekly leagues. Everyone starts in Acorn. A season runs Monday to Sunday.
 * Points come from cup battles; harder cups are worth more, and only the first
 * BATTLE_CAP battles of the week count, so winning well beats playing all day.
 * Top PROMOTE of a group of GROUP move up, bottom DEMOTE move down (never below Acorn).
 * Nothing is lost but your place: rewards are a season ribbon and bragging rights.
 */
import type { Tier } from "./ladder";

export const RUNGS = [
  { id: "acorn", name: "Acorn League", icon: "🌰", color: "#c8935a", glow: "#f6d7a8", podium: "teams" as "teams" | "mighty" },
  // More leagues (Clover, Blossom, Lantern, Moon) come later; moving up and down needs more than one.
] as const;
export type RungId = (typeof RUNGS)[number]["id"];

export const GROUP = 16;
export const PROMOTE = 4;
export const DEMOTE = 4;
export const BATTLE_CAP = 30;
export const CUP_MULT: Record<Tier, number> = { meadow: 1, sunset: 2, moonlit: 3 };
/** A clean sweep of a cup comes to 9 a battle at most, which is what the server allows. */
export const WIN_PTS = 2;
export const DRAW_PTS = 1;
export const CUP_BONUS = 3;

export interface LeagueGroup { seat: number; rivals: { seat: number; points: number; finis: number[] }[] }
export interface LeagueState {
  week: string;
  rung: number;
  points: number;
  battles: number;
  wins: number;
  /** Damage each of your Finis dealt this week (only counted battles). */
  damage?: Record<number, number>;
  /** What happened at the end of the previous season. */
  last?: { week: string; place: number; from: number; to: number };
  ribbons?: { week: string; rung: number; place: number }[];
  /** Won your group last week: you hold that league's cup for this week. */
  holds?: { week: string; rung: number };
  /** Your seat and the real teams in your group, from the server. */
  group?: LeagueGroup;
  /** Unopened Acorn Packs. */
  packs?: number;
  /** Extra coins waiting for your next cup run (from packs). */
  headStart?: number;
}

/** Extra coins at the start of every cup run while you hold a league cup. */
export const TROPHY_SNACKS = 1;
export const cupName = (rung: number) => RUNGS[rung].name.replace(" League", " Cup");
/** The league cup you hold this week, if any. */
export const heldCup = (s: LeagueState | undefined, t = Date.now()) =>
  s?.holds && s.holds.week === weekOf(t) ? s.holds.rung : null;

/** ISO-ish week id from Monday 00:00 local time, e.g. "2026-12-21". */
export function weekOf(t = Date.now()): string {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function weekEnds(week: string): Date {
  const [y, m, d] = week.split("-").map(Number);
  return new Date(y, m - 1, d + 7);
}
/** 0 at Monday 00:00, 1 at the end of Sunday. */
export function weekProgress(week: string, t = Date.now()): number {
  const end = weekEnds(week).getTime();
  return Math.min(1, Math.max(0, 1 - (end - t) / (7 * 864e5)));
}

export const freshLeague = (t = Date.now()): LeagueState => ({ week: weekOf(t), rung: 0, points: 0, battles: 0, wins: 0, ribbons: [] });

export function pointsFor(outcome: "you" | "them" | "draw", tier: Tier, cupWon: boolean): number {
  const m = CUP_MULT[tier] ?? 1;
  return (outcome === "you" ? WIN_PTS : outcome === "draw" ? DRAW_PTS : 0) * m + (cupWon ? CUP_BONUS * m : 0);
}

/** Add one battle. Battles past the weekly cap still give XP, just no league points. */
export function addBattle(s: LeagueState, outcome: "you" | "them" | "draw", tier: Tier, cupWon: boolean, t = Date.now(), dealt: Record<number, number> = {}): LeagueState {
  const cur = rollover(s, t, finalPlace);
  if (cur.battles >= BATTLE_CAP) return cur;
  const damage = { ...cur.damage };
  for (const [id, n] of Object.entries(dealt)) damage[+id] = (damage[+id] ?? 0) + n;
  return { ...cur, damage, battles: cur.battles + 1, wins: cur.wins + Number(outcome === "you"), points: cur.points + pointsFor(outcome, tier, cupWon) };
}

// ── Rivals: real teams where players have joined, practice teams in the empty seats ───────────────────────────
const NAMES = ["Puddle Pals", "Mochi Squad", "Starlight Trio", "Moss Gang", "Bun Brigade", "Tea Kettles", "Pebble Pack", "Cloud Hoppers", "Honey Bees", "Sprout Crew", "Pickle Club", "Sock Puppets", "Jelly Jam", "Comet Kids", "Button Bunch", "Wobble Team", "Petal Party", "Snuggle Force", "Nimbus Nine", "Paper Lanterns"];
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
/** Everyone in a group sees the same preset name for a seat, so nothing a player typed reaches a stranger. */
export function seatName(week: string, seat: number): string {
  const r = rng(hash("names:" + week));
  const names = [...NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  return names[seat];
}
/** Checks the server's reply before it is saved. */
export function readGroup(data: unknown, known: Set<number>): LeagueGroup | null {
  const d = data as LeagueGroup | null;
  const seatOk = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < GROUP;
  if (!d || !seatOk(d.seat) || !Array.isArray(d.rivals)) return null;
  const rivals = d.rivals
    .filter((r) => r && seatOk(r.seat) && r.seat !== d.seat && Number.isInteger(r.points) && r.points >= 0 &&
      Array.isArray(r.finis) && r.finis.length === 3 && r.finis.every((id) => known.has(id)))
    .map(({ seat, points, finis }) => ({ seat, points, finis }));
  return { seat: d.seat, rivals };
}
export interface Row { name: string; points: number; you?: boolean; real?: boolean; finis?: number[]; dmg?: number[] }

/** Your group of GROUP: you, the real teams in it, and practice rivals whose points grow through the week. */
export function standings(s: LeagueState, rosterIds: number[], you: { name: string; finis: number[] }, t = Date.now()): Row[] {
  const r = rng(hash(s.week + ":" + s.rung));
  const p = weekProgress(s.week, t);
  const mySeat = s.group?.seat ?? GROUP - 1;
  // Higher leagues have stronger, busier rivals.
  const scale = 40 + s.rung * 18;
  const rows: Row[] = Array.from({ length: GROUP }, (_, seat): Row => {
    const name = seatName(s.week, seat);
    const talent = 0.35 + r() * 0.9;
    const pick = () => rosterIds[Math.floor(r() * rosterIds.length)];
    const points = Math.round(scale * talent * Math.pow(p, 0.8));
    const share = [r(), r(), r()];
    const sum = share[0] + share[1] + share[2];
    return { name, points, finis: [pick(), pick(), pick()], dmg: share.map((x) => Math.round(points * 2.4 * (x / sum))) };
  });
  for (const { seat, points, finis } of s.group?.rivals ?? []) rows[seat] = { name: rows[seat].name, points, finis, real: true };
  rows.splice(mySeat, 1);
  rows.push({ name: you.name, points: s.points, you: true, finis: you.finis, dmg: you.finis.map((id) => s.damage?.[id] ?? 0) });
  return rows.sort((a, b) => b.points - a.points || Number(!!b.you) - Number(!!a.you));
}

/** Start a new season if the week changed, moving you up or down by your final place. */
export function rollover(s: LeagueState, t = Date.now(), finalPlace?: (old: LeagueState) => number): LeagueState {
  const week = weekOf(t);
  if (s.week === week) return s;
  const place = finalPlace?.(s) ?? GROUP;
  const played = s.battles > 0;
  let to = s.rung;
  if (played && place <= PROMOTE) to = Math.min(RUNGS.length - 1, s.rung + 1);
  else if (played && place > GROUP - DEMOTE) to = Math.max(0, s.rung - 1);
  const ribbons = played && place <= 3 ? [...(s.ribbons ?? []), { week: s.week, rung: s.rung, place }] : s.ribbons ?? [];
  const holds = played && place === 1 ? { week, rung: s.rung } : undefined;
  const packs = (s.packs ?? 0) + packsFor(played ? place : GROUP + 1, s.battles);
  return { week, rung: to, damage: {}, holds, packs, headStart: s.headStart, points: 0, battles: 0, wins: 0, ribbons, last: played ? { week: s.week, place, from: s.rung, to } : s.last };
}

/** Where you finished in a season's group, judged at the very end of its week. */
export const finalPlace = (s: LeagueState) =>
  standings(s, [0], { name: "", finis: [] }, weekEnds(s.week).getTime() - 1).findIndex((r) => r.you) + 1;
/** Bring a saved league up to this week. */
export const currentLeague = (s: LeagueState | undefined, t = Date.now()) => {
  const cur = rollover(s ?? freshLeague(t), t, finalPlace);
  return cur.rung < RUNGS.length ? cur : { ...cur, rung: RUNGS.length - 1 };
};

/** The three Finis in the group who dealt the most damage this week. */
export function mightiest(rows: Row[]) {
  return rows
    .flatMap((r) => (r.finis ?? []).map((id, i) => ({ id, team: r.name, you: !!r.you, damage: r.dmg?.[i] ?? 0 })))
    .sort((a, b) => b.damage - a.damage)
    .slice(0, 3);
}

// ── Acorn Packs ─────────────────────────────────────────────────────────────
/** Packs earned at the end of a season: by place, plus one for taking part. */
export const PACK_PRIZES: { place: string; packs: number; extra?: string }[] = [
  { place: "1st", packs: 3, extra: "and the Acorn Cup" },
  { place: "2nd", packs: 2 },
  { place: "3rd – 5th", packs: 1 },
];
export const TAKING_PART = 10;
export function packsFor(place: number, battles: number): number {
  const byPlace = place === 1 ? 3 : place === 2 ? 2 : place <= 5 ? 1 : 0;
  return byPlace + (battles >= TAKING_PART ? 1 : 0);
}

export type PackCard =
  | { kind: "souvenir"; id: string; label: string; emoji: string; rare: true }
  | { kind: "xp"; tokenId: number; amount: number }
  | { kind: "bond"; tokenId: number; amount: number }
  | { kind: "coins"; amount: number }
  | { kind: "snack"; snack: "berry" | "acorn"; amount: number };

/** Three cards. About one pack in six has a souvenir you don't own yet. */
export function openPack(seed: number, squad: number[], unowned: { id: string; label: string; emoji: string }[]): PackCard[] {
  const r = rng(seed >>> 0 || 1);
  const who = () => squad[Math.floor(r() * squad.length)] ?? 0;
  const cards: PackCard[] = [];
  let gotSouvenir = false;
  for (let i = 0; i < 3; i++) {
    const roll = r();
    if (!gotSouvenir && unowned.length && roll < (i === 2 ? 0.17 : 0.04)) {
      const s = unowned[Math.floor(r() * unowned.length)];
      cards.push({ kind: "souvenir", ...s, rare: true });
      gotSouvenir = true;
    } else if (roll < 0.35) cards.push({ kind: "coins", amount: 2 });
    else if (roll < 0.65) cards.push({ kind: "bond", tokenId: who(), amount: 2 });
    else cards.push({ kind: "xp", tokenId: who(), amount: 40 });
  }
  return cards;
}
