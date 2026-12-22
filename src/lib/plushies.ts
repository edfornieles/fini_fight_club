/**
 * Phygital plushie registry — maps the QR / NFC woven tag code inside a
 * physical Fini plushie to its living digital twin.
 *
 * Right now these are preview/demo editions pointing at real rigged Finis from
 * `roster.ts`. Before launch, swap `resolvePlushieCode` for a Supabase Edge
 * Function call that verifies single-use serial codes and binds ownership to
 * the user's account.
 */
import { roster, type Fini } from "../game/run/roster";

export interface PlushieEdition {
  code: string;
  tokenId: number;
  edition: string;
  tagline: string;
  loves: string;
  color: string;
  /** Default mood link offered during unboxing. */
  defaultLink: { sourceId: string; config: Record<string, string> };
}

export const PLUSHIE_EDITIONS: PlushieEdition[] = [
  {
    code: "plush-001",
    tokenId: 1077,
    edition: "Series 1 · Pocket Shield",
    tagline: "Very brave for someone made of fleece. Keeps bad vibes off your desk.",
    loves: "Cozy rainstorms & warm toast",
    color: "#ffdfea",
    defaultLink: { sourceId: "daycycle", config: {} },
  },
  {
    code: "plush-002",
    tokenId: 1083,
    edition: "Series 1 · Big Cheer",
    tagline: "Always first to celebrate a goal, even the tiny everyday ones.",
    loves: "Match day scarves & belly pats",
    color: "#fbe29b",
    defaultLink: { sourceId: "sports", config: { team: "Arsenal" } },
  },
  {
    code: "plush-003",
    tokenId: 1214,
    edition: "Series 1 · Sunbeam",
    tagline: "Collects shiny weather forecasts and sleeps with one ear up.",
    loves: "Clear skies & picnic blankets",
    color: "#d2c3f2",
    defaultLink: { sourceId: "weather", config: { city: "London" } },
  },
  {
    code: "plush-004",
    tokenId: 1,
    edition: "Series 1 · Bedtime Buddy",
    tagline: "Extra squishy after 8pm. Strictly pro-cocoa.",
    loves: "Sleepy moons & bedtime stories",
    color: "#d6f5ec",
    defaultLink: { sourceId: "daycycle", config: {} },
  },
];

const byToken = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

export function resolvePlushieCode(raw?: string | null): { edition: PlushieEdition; fini: Fini } {
  const code = (raw ?? "").trim().toLowerCase();
  const edition =
    PLUSHIE_EDITIONS.find((p) => p.code === code) ??
    PLUSHIE_EDITIONS.find((p) => byToken.get(p.tokenId)?.name.toLowerCase() === code) ??
    PLUSHIE_EDITIONS[0];
  return { edition, fini: byToken.get(edition.tokenId) ?? roster[0] };
}
