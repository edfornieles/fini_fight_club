/** Loaded only when someone talks (TalkToBud.tsx): the race courses it reads names from are big.
 *  What a Finiboo has really done, in plain sentences for the chat (api/bud-chat.js). Everything here happened;
 *  where something hasn't, it says so, or the chat would make it up. */
import type { BattleLog, FiniRecord } from "../state/dojoStore";
import type { Rival } from "./rivals";
import { trackBook, type Career } from "./rally/career";
import { courses, cups, type Track } from "./rally/course";

const nth = (n: number) => ["", "first", "second", "third", "fourth", "last"][n] ?? `number ${n}`;
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const clock = (s: number) => (s < 60 ? `${s.toFixed(1)} seconds` : `${Math.floor(s / 60)} min ${(s % 60).toFixed(1)} s`);
const LABELS = /^(player team|practice rival|friend.s snapshot)$/i;
/** Some rivals only have the game's own label, which is no name to say out loud. */
export const rivalName = (label: string) => (LABELS.test(label.trim()) ? "another player's team" : label);

export function agoWords(ms: number) {
  const m = Math.round(ms / 60000), h = Math.round(m / 60), d = Math.round(h / 24);
  return m < 2 ? "just now" : m < 60 ? `${m} minutes ago` : h < 24 ? `${h} ${h === 1 ? "hour" : "hours"} ago` : d === 1 ? "yesterday" : `${d} days ago`;
}

export function racesOf(book: Career | null, now: number): string[] {
  if (!book) return ["You have never raced in Rally."];
  const said: string[] = [];
  const last = book.last;
  if (last) said.push(`Your latest race: ${agoWords(now - last.at)}, ${cups[last.cup]?.name ?? ""} Cup on ${courses[last.track].name}. You came ${nth(last.place)} of 5 in ${clock(last.time)}.`);
  for (const track of Object.keys(courses) as Track[]) {
    const b = trackBook(book, track);
    if (b) said.push(`On ${courses[track].name} you've raced ${times(b.races)} and won ${b.wins ? times(b.wins) : "none"}. Best finish: ${nth(b.place)}. Best time: ${clock(b.best)}.`);
  }
  if (!last) said.push("You don't remember which race was the latest.");
  return said;
}

/** What else the two of you have done. */
export const togetherWords = (cups: number, fed: number): string[] => [
  ...(cups ? [`You and your friend have won ${cups === 1 ? "a cup" : `${cups} cups`} together.`] : []),
  ...(fed > 0 ? [`Your friend has fed you ${times(fed)} today.`] : []),
];

/** The one it can't stop talking about, told to "you", the Finiboo. */
export function rivalWords(r: Rival | null, name: string, livesHere: boolean, now: number): string {
  if (!r) return "";
  const where = r.on === "battle" ? "in a Fight Club battle" : `in a race on ${courses[r.on].name}`;
  const score = `${name} has beaten you ${times(r.lost)}, and you've beaten ${name} ${r.won ? times(r.won) : "never"}. The last time was ${agoWords(now - r.at)}, ${where}.`;
  return `${score} ${r.settled ? `You've got your own back, and you're unbearable about it.` : `It isn't settled, and you can't leave it alone.`}${livesHere ? ` ${name} also lives with you now, which makes breakfast awkward.` : ""}`;
}

export function battlesOf(tokenId: number, history: readonly BattleLog[], record: FiniRecord, now: number): string[] {
  if (!record.fought && !history.some((b) => b.ids.includes(tokenId))) return ["You have never been in a Fight Club battle."];
  const latest = history.filter((b) => b.ids.includes(tokenId)).slice(0, 3).map((b) => {
    const end = b.outcome === "you" ? "won against" : b.outcome === "them" ? "lost to" : "drew with";
    const down = b.ko[tokenId] ?? 0;
    return `${agoWords(now - b.at)}: ${end} ${rivalName(b.rival)}${down ? `, and you knocked out ${down}` : ""}${b.star === tokenId ? "; you were the star of it" : ""}.`;
  });
  return [
    `You've fought in ${record.fought} Fight Club ${record.fought === 1 ? "battle" : "battles"} and won ${record.won}.`,
    ...(latest.length ? [`Latest battles: ${latest.join(" ")}`] : []),
  ];
}
