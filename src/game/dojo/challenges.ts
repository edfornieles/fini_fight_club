import { baseUnit, MOVE_LIST, SNACK_LIST, newDojoRun, type DojoRun, type DojoUnit } from "./index";
import { roster } from "../run/roster";
import { createRng } from "../rng";

// No player identifiers, custom names, save files or executable effects in links.
// Friendlies are unranked. Only the local Cup can award career progress.
export function snapshot(team: DojoUnit[]) {
  return (
    "v1." + team.map((u) => [u.tokenId, u.atk, u.hp, u.move, u.moveLv ?? 1, u.held ?? "-"].join(".")).join("~")
  );
}
export function readSnapshot(value: string): DojoUnit[] | null {
  if (!value.startsWith("v1.") || value.length > 240) return null;
  const rows = value.slice(3).split("~");
  if (rows.length !== 3) return null;
  const units: DojoUnit[] = [];
  for (const row of rows) {
    const fields = row.split(".");
    const [id, atk, hp, move, level, held] = fields;
    const f = roster.find((x) => String(x.tokenId) === id);
    const action = MOVE_LIST.find((x) => x.id === move);
    const gear = SNACK_LIST.find((x) => x.id === held);
    if (
      fields.length !== 6 ||
      !f ||
      units.some((x) => x.tokenId === f.tokenId) ||
      !action ||
      (!gear && held !== "-") ||
      ![atk, hp].every((x) => /^[1-9][0-9]?$/.test(x)) ||
      !/^[123]$/.test(level)
    )
      return null;
    units.push({
      ...baseUnit(f),
      atk: Number(atk),
      hp: Number(hp),
      move: action.id,
      moveLv: Number(level) as 1 | 2 | 3,
      held: gear?.id ?? null,
    });
  }
  return units;
}

export function weekOf(now = new Date()) {
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}
export function weekly(week: string) {
  const seed = Number(week.replaceAll("-", ""));
  const challenge = newDojoRun(seed);
  const rng = createRng(seed);
  const bag: DojoRun["bag"] = [];
  while (bag.length < 3) bag.push(rng.pick(SNACK_LIST.filter((x) => !bag.includes(x.id))).id);
  return { ...challenge, rivalLabel: "Meadow Monday", bag };
}
export function friendly(cup: DojoRun, code: string): DojoRun | null {
  const rival = readSnapshot(code);
  if (!rival) return null;
  return {
    ...cup,
    phase: "camp",
    battle: undefined,
    rival,
    rivalLabel: "Friend’s snapshot",
    bag: [],
    packing: undefined,
  };
}
export function challengeScore(b: NonNullable<DojoRun["battle"]>) {
  const last = b.frames[b.frames.length - 1];
  return (
    (b.outcome === "you" ? 100 : b.outcome === "draw" ? 50 : 0) + last.you.reduce((sum, u) => sum + u.hp, 0)
  );
}
