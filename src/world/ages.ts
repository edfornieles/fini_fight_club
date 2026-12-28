/** Roughly how old someone is, so a Finiboo can talk to them properly (VOICES in api/bud-chat.js). Never a birthday. */
export const AGES = { teen: "14 to 17", twenties: "18 to 29", grown: "30 and over" } as const;
export type Age = keyof typeof AGES;
/** "unsaid": they'd rather not say, so they get the youngest voice and aren't asked again. */
export type SaidAge = Age | "unsaid";
export const isAge = (v: unknown): v is SaidAge => v === "unsaid" || (typeof v === "string" && Object.hasOwn(AGES, v));
