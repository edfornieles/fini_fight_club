/** A long reply, told as short speech bubbles that follow one another. */

/** About four lines on a phone. */
const ROOM = 84;
/** A full stop after one of these doesn't end a sentence ("St. Pauli", "United vs. Leeds"). */
const SHORT = /(?:^|\s)(?:St|Mr|Mrs|Ms|Dr|vs|v|No|[A-Z])\.$/;

function sentences(text: string): string[] {
  const out: string[] = [];
  for (const piece of text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…]["'”’)]?) /)) {
    const last = out[out.length - 1];
    if (last && SHORT.test(last)) out[out.length - 1] = `${last} ${piece}`;
    else if (piece) out.push(piece);
  }
  return out;
}

/** A sentence too long for one bubble, broken after a comma if there is one in the second half, otherwise before a joining word, otherwise between words. */
function broken(sentence: string): string[] {
  const out: string[] = [];
  let rest = sentence;
  while (rest.length > ROOM) {
    const head = rest.slice(0, ROOM + 1), comma = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(": "));
    const join = Math.max(..."and but so or because while when which who that if than".split(" ").map((w) => head.lastIndexOf(` ${w} `)));
    const at = comma > ROOM / 2 ? comma + 1 : join > ROOM / 3 ? join : head.lastIndexOf(" ");
    if (at <= 0) break; // one enormous word: the bubble wraps it
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  return [...out, rest];
}

/** A new line always starts a new bubble, so what has come so far keeps its bubbles while the rest arrives. */
export function bubbles(text: string): string[] {
  if (text.includes("\n")) return text.split("\n").filter((t) => t.trim()).flatMap(bubbles);
  const out: string[] = [];
  let open = false; // whether the last bubble may take another sentence
  for (const s of sentences(text)) {
    const parts = broken(s), last = out[out.length - 1];
    if (open && parts.length === 1 && last.length + 1 + s.length <= ROOM) out[out.length - 1] = `${last} ${s}`;
    else out.push(...parts);
    open = parts.length === 1;
  }
  return out;
}

/** How long a bubble stays before the next, in ms: a brisk reading pace (ed, 28 December 2026: "speed the chat up"); it can be turned back. */
export const readingTime = (bubble: string) => 900 + bubble.length * 45;
