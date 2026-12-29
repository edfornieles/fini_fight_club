/** One Finiboo looked after by a few friends: two for now, and nothing here minds up to five. Everything anyone does is a
 *  small deed, and how the Finiboo feels is worked out from the deeds, so every phone comes to the same answer.
 *  No storage and no network here: see keep.ts. Rules worth keeping:
 *  - Being away never stresses it, and nobody is ever told that somebody hasn't been.
 *  - Whoever wound it up can only half calm it. Somebody else has to do the rest, or it sleeps it off by morning.
 *  - Nothing anyone types is in here. There is nothing to type. */
export const SEATS = 5;
export const WINDS = ["treat", "fizzy", "race", "poke", "late"] as const;
export const CALMS = ["hum", "cocoa", "breathe", "brush"] as const;
export type Wind = (typeof WINDS)[number];
export type Calm = (typeof CALMS)[number];
export type What = Wind | Calm | "tell";
/** `seat` is who did it: 0 is whoever sent the link. `extra` is which message was passed on, and nothing else. */
export type Deed = { id: string; seat: number; what: What; extra?: string; at: number };
/** `nick` is what the Finiboo calls them (words.ts): people give no names here. */
export type Friend = { seat: number; nick: number; knack: Calm };
export type Pal = { id: string; fini: number; friends: Friend[]; deeds: Deed[] };

export type Level = "calm" | "wobbly" | "frazzled" | "meltdown";
export const levelOf = (fuss: number): Level => (fuss >= 85 ? "meltdown" : fuss >= 55 ? "frazzled" : fuss >= 25 ? "wobbly" : "calm");
const MAX = 100, HOUR = 3_600_000;
/** What it gets over by itself, so the worst day is gone after a night's sleep. */
export const FADES = 10;
/** As far down as anyone can bring the fuss they made themselves. */
export const OWN_FLOOR = 45;
export const SOOTHES = 34, KNACK_SOOTHES = 68;
/** How long it remembers that you have already done that. */
const LATELY = 2 * HOUR;
/** The first few are welcome. After that, each one winds it up by this much. */
const WIND: Record<Wind, { free: number; adds: number }> = {
  treat: { free: 2, adds: 18 }, fizzy: { free: 0, adds: 24 }, race: { free: 1, adds: 22 }, poke: { free: 1, adds: 12 }, late: { free: 0, adds: 28 },
};
export const isCalm = (w: What): w is Calm => (CALMS as readonly string[]).includes(w);
export const isWind = (w: What): w is Wind => (WINDS as readonly string[]).includes(w);

/** How much of the fuss each seat made. */
type Fuss = { by: number[]; at: number };
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
function faded(f: Fuss, at: number): Fuss {
  const was = sum(f.by), now = Math.max(0, was - (Math.max(0, at - f.at) / HOUR) * FADES);
  return { by: was ? f.by.map((n) => (n * now) / was) : f.by, at: Math.max(f.at, at) };
}

export type Said = {
  /** False if it wouldn't: it is past being fed or raced, or there was nothing to calm. */
  ok: boolean;
  before: Level; after: Level;
  /** Which one in a row this was, for treats, races and pokes. */
  nth: number;
  /** It did what it could, but they made this mess themselves. */
  stuck: boolean;
};
/** Everything so far, and what each deed did. */
export function replay(pal: Pal, until = Infinity) {
  let f: Fuss = { by: Array(SEATS).fill(0), at: 0 };
  const done: (Deed & Said)[] = [], alone = pal.friends.length < 2;
  for (const d of [...pal.deeds].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    if (d.at > until) break;
    f = faded(f, d.at);
    const by = [...f.by], before = levelOf(sum(by));
    let nth = 0, ok = true, stuck = false;
    if (isWind(d.what)) {
      nth = 1 + done.filter((o) => o.ok && o.what === d.what && d.at - o.at < LATELY).length;
      ok = before !== "meltdown";
      if (ok && nth > WIND[d.what].free) by[d.seat] += Math.min(WIND[d.what].adds, MAX - sum(by));
    } else if (isCalm(d.what)) {
      ok = sum(by) > 0;
      let left = pal.friends.find((x) => x.seat === d.seat)?.knack === d.what ? KNACK_SOOTHES : SOOTHES;
      by.forEach((n, seat) => { if (seat === d.seat) return; const off = Math.min(n, left); by[seat] -= off; left -= off; });
      const own = by[d.seat], floor = alone ? 0 : Math.min(own, OWN_FLOOR);
      by[d.seat] = Math.max(floor, own - left);
      stuck = !alone && by[d.seat] >= 25 && by[d.seat] === floor;
    }
    f = { by, at: f.at };
    done.push({ ...d, ok, before, after: levelOf(sum(by)), nth, stuck });
  }
  return { fuss: f, done };
}
/** How it is right now, and who has it to thank. */
export function now(pal: Pal, at = Date.now()) {
  const { fuss, done } = replay(pal, at), by = faded(fuss, at).by, much = sum(by), most = Math.max(...by);
  return { much, level: levelOf(much), by, done, /** Whoever made most of it, if anyone did. */ culprit: much >= 25 ? by.indexOf(most) : -1 };
}
/** What one more deed would do, without doing it. */
export const would = (pal: Pal, d: Deed): Said => replay({ ...pal, deeds: [...pal.deeds, d] }).done.find((x) => x.id === d.id)!;
/** Whether this one could finish the job, or somebody else is needed. */
export const needsAnother = (pal: Pal, seat: number, at = Date.now()) => pal.friends.length > 1 && now(pal, at).by[seat] >= 25;

/** Deeds kept: enough for the story, and never a record of somebody's month. */
export const KEEPS = 7 * 24 * HOUR;
export const recent = (deeds: Deed[], at = Date.now()) => deeds.filter((d) => at - d.at < KEEPS).slice(-200);
