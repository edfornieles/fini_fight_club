import { roster } from "./roster";

/** The ones that could only be had for a month, oldest first. Their rows are in roster.ts. */
export const newSpecials = roster.filter((f) => f.only);
