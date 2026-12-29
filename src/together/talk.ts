/** What two friends say to each other, in a window of its own, and the questions their Finiboo butts in with.
 *  A question is answered by everyone separately: you see your friend's answer once you've given yours.
 *  No AI is asked, so nothing they type leaves for anyone else. No storage here: see keep.ts. */
import { type Level } from "./pal";

/** `say` is typed. `ask` is the Finiboo's question, and `text` is which one. `answer` is typed, for the question `to`.
 *  An answer you may not see yet comes without its text, and so does anything taken back (`gone`). */
export type Note = { id: string; seat: number; kind: "say" | "ask" | "answer"; text: string | null; to?: string; gone?: boolean; at: number };
export const LONGEST = 300;

export const QUESTIONS: Record<string, string> = {
  cupboard: "Quick one. Which of you would last longer locked in a cupboard with me?",
  banned: "If you could ban one word for ever, which one goes?",
  smell: "What's the best smell? I say rain. You're allowed to be wrong.",
  boat: "You two have a boat. I'm the captain, obviously. What's it called?",
  confess: "I once ate a letter. What's the pettiest thing you've ever done?",
  song: "What song is stuck in your head? I've had the same one since I hatched.",
  chair: "A chair has insulted one of you. Which of you, and what did it say?",
  useless: "What do you know far too much about? Mine's puddles.",
  animal: "Which animal gets away with too much? I've got a list. It's all geese.",
  sandwich: "Describe the other one as a sandwich. Be fair.",
  rule: "You're in charge for one day. What's the first rule?",
  crumbs: "Is a crisp sandwich a meal, or a cry for help?",
  fear: "What harmless thing gives you the creeps? I don't trust curtains.",
  museum: "There's a museum of your week. What's in the glass case?",
  win: "What would the other one win a medal for? Nothing sporty. Think.",
  lie: "What's a tiny lie everyone tells? I tell people I've read the book.",
  jumper: "You find ten pounds in an old jumper. What's it spent on by teatime?",
  hill: "What silly thing would you argue about all night? I'll hold your coats.",
  invent: "What needs inventing? I'd like a hat that agrees with me.",
  film: "Who plays each of you in the film? I'm playing myself. It's in my contract.",
  older: "What did you believe for much too long? I thought the moon was following me.",
  late: "What are you always late for, and what's your best excuse?",
  trade: "You can swap one skill with each other. What do you take?",
  quiet: "What's better when nobody's talking? I've been told it's most things.",
};
/** Only asked when there's somebody to blame. */
export const BLAME: Record<string, string> = { fault: "Look at the state of me. One name each. Who did this?" };
export const questionOf = (id: string | null) => QUESTIONS[id ?? ""] ?? BLAME[id ?? ""] ?? "I had a question. It's gone. It was a good one.";
const VERDICTS = [
  "I've read both. I'm not angry. I'm taking notes.", "Interesting. One of you is right, and I'm not saying which.", "I asked for answers and I got these.",
  "Good. I'll be thinking about that in the bath.", "Neither of you mentioned me. Noted.", "That's going on the wall.", "I knew it. I've known it for ages.", "I feel closer to both of you, and slightly worried.",
];
const mix = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export const verdictOn = (id: string) => VERDICTS[mix(id) % VERDICTS.length];

/** The next question: each comes up once before any comes round again, in an order of this pair's own. */
export function nextQuestion(pal: string, notes: Note[], level: Level): string {
  const asked = notes.filter((n) => n.kind === "ask").map((n) => n.text ?? "");
  if (level !== "calm" && !asked.slice(-6).includes("fault")) return "fault";
  const times = (id: string) => asked.filter((a) => a === id).length;
  return Object.keys(QUESTIONS).sort((a, b) => times(a) - times(b) || mix(pal + a) - mix(pal + b))[0];
}

export type Item = { kind: "say"; note: Note } | { kind: "ask"; note: Note; answers: Note[]; /** You haven't said yours. */ open: boolean; /** Everybody has. */ all: boolean };
/** What one friend sees, oldest first. Answers sit under their question, and are blank until you've given your own. */
export function seenBy(notes: Note[], me: number, seats: number): Item[] {
  return [...notes].sort((a, b) => a.at - b.at).flatMap((note): Item[] => {
    if (note.kind === "say") return [{ kind: "say", note }];
    if (note.kind === "answer") return [];
    const answers = notes.filter((n) => n.kind === "answer" && n.to === note.id).sort((a, b) => a.seat - b.seat), open = !answers.some((n) => n.seat === me);
    return [{ kind: "ask", note, open, all: answers.length >= seats, answers: open ? answers.map((n) => ({ ...n, text: null })) : answers }];
  });
}
/** One question at a time: yours has to be answered before you can have another. */
export const waitingOn = (notes: Note[], me: number) => notes.filter((n) => n.kind === "ask").find((a) => !notes.some((n) => n.kind === "answer" && n.to === a.id && n.seat === me));

/** Why something can't be sent, or "" if it can. The server says the same (migration 0057). */
export function wrongWith(text: string): string {
  const t = text.trim();
  if (!t) return "Say something first.";
  if (t.length > LONGEST) return "That's a bit long. Send it in two.";
  if (/https?:|www\.|\S@\S+\.\S|\b[a-z0-9-]+\.(com|net|org|io|gg|co|me|uk|app|ly|tv|xyz)\b/i.test(t)) return "No links or email addresses in here.";
  if (/(?:\+|\b)(?:\d[\s().-]?){9,}\d\b/.test(t)) return "No phone numbers in here.";
  return "";
}
