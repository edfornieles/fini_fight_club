/** The sports a Finiboo can follow, and the words each one uses. Sources.java has the same numbers. */
export const SPORTS = ["soccer", "gridiron", "basketball", "baseball", "hockey"] as const;
export type Sport = (typeof SPORTS)[number];
export type SportFacts = {
  /** What TheSportsDB calls it. */ db: string; name: string; emoji: string;
  /** Winning or losing by this many is a big day. */ big: number;
  /** How long a game is on for, in hours, breaks and all. */ long: number;
  /** The plate on the scoreboard once it's over, and what they do to begin. */ over: string; begins: string;
  /** Written with the visitors first, as they are in America. */ visitorsFirst: boolean;
};
export const FACTS: Record<Sport, SportFacts> = {
  soccer: { db: "Soccer", name: "Football", emoji: "⚽", big: 3, long: 2, over: "FULL TIME", begins: "Kick-off", visitorsFirst: false },
  gridiron: { db: "American Football", name: "American football", emoji: "🏈", big: 17, long: 3.5, over: "FINAL", begins: "Kickoff", visitorsFirst: true },
  basketball: { db: "Basketball", name: "Basketball", emoji: "🏀", big: 20, long: 2.75, over: "FINAL", begins: "Tip-off", visitorsFirst: true },
  baseball: { db: "Baseball", name: "Baseball", emoji: "⚾", big: 6, long: 3.5, over: "FINAL", begins: "First pitch", visitorsFirst: true },
  hockey: { db: "Ice Hockey", name: "Ice hockey", emoji: "🏒", big: 4, long: 3, over: "FINAL", begins: "Puck drop", visitorsFirst: true },
};
/** Null for a sport that has no place of its own here. */
export const sportOf = (db: string | null | undefined): Sport | null => SPORTS.find((s) => FACTS[s].db.toLowerCase() === (db ?? "").trim().toLowerCase()) ?? null;
