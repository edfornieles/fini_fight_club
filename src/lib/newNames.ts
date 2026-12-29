/** Finiboos who changed names after they were out. Cards, chat and pages take the name from the roster; this is for what was
 *  already written down with the old one: a diary, a battle, a chat, a note. ed, 29 December 2026: Marxboo is Marxiboo. */
const NEW_NAMES: Record<string, string> = { Marxboo: "Marxiboo" };
/** Words, or saved JSON as it was stored, with today's names in it. */
export const newNames = <T extends string | null>(words: T): T =>
  (words === null ? words : Object.entries(NEW_NAMES).reduce<string>((s, [old, now]) => s.replaceAll(old, now), words)) as T;
