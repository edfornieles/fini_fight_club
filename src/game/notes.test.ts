import { describe, expect, it } from "vitest";
import { honest, mayKeep, readAnswer } from "../../api/_lib/keep.js";
import { cleanBook, correct, forget, joinBooks, kept, markAsked, readOut, spelled, toAsk, weekAhead, write, type Book } from "./notes";

const at = (day: number, h = 12) => new Date(2026, 11, day, h).getTime(), DAY = 864e5;
let n = 0;
const add = (b: Book, now: number, ...w: Parameters<typeof write>[1]) => write(b, w, kept(b, now), now, () => `n${++n}`);
const exam = { do: "keep", kind: "day", text: "Has a maths exam", day: "2026-12-31", ask: "How did maths go?" } as const;
const empty: Book = { notes: [] };

describe("what may be written down", () => {
  it.each(["Learning the drums", "Hates olives", "Has a maths exam", "Has a dog called Biscuit", "Wants to make films", "Best friend is called Maya", "In the school play", "Fell out with Maya", "Is reading Dune", "Goes to the cinema on Fridays", "Started a new job at a bakery", "Has a football trial"])("%s: yes", (t) => expect(mayKeep(t)).toBe(true));
  it.each(["Goes to Hill Park School", "Attends Leeds University", "Lives at 14 Elm Street", "Email is a@b.com", "Phone is 07700 900 123", "Lives in SW1A 1AA", "Has asthma", "Feels depressed", "On a diet", "Is gay", "Is Muslim", "Votes Labour", "Mum has cancer", "Parents are getting divorced", "Maya told them a secret", "On Instagram as @floss99", "", null])("%s: no", (t) => expect(mayKeep(t)).toBe(false));
  it("leaves the weekday out of a dated note, and in a weekly habit", () => {
    const read = (kind: string, text: string) => {
      const note = readAnswer(JSON.stringify({ reply: "Ooh!", notes: [{ kind, text, day: kind === "day" ? "2026-12-31" : null, ask: null }] }), "2026-12-28")?.notes[0];
      return note && "text" in note ? note.text : "";
    };
    expect(read("day", "Has a maths test on Thursday")).toBe("Has a maths test");
    expect(read("day", "Has a test on Thursday morning in maths")).toBe("Has a test in maths");
    expect(read("day", "Going to a party tomorrow.")).toBe("Going to a party");
    expect(read("stays", "Plays drums on Thursdays")).toBe("Plays drums on Thursdays");
  });
  it("keeps a thing with no usable day as something lately, and leaves out what is private", () => {
    const n = (text: string, kind = "lately", day: string | null = null) => ({ kind, text, day, ask: null });
    const r = readAnswer(JSON.stringify({ notes: [n("Has a test", "day", "2025-01-01"), n("Has asthma")], forget: [2, 0], confessed: false, reply: " Hm. " }), "2026-12-28");
    expect(r).toEqual({ said: "Hm.", confessed: false, dropped: 1, notes: [{ do: "drop", n: 2 }, { do: "keep", kind: "now", text: "Has a test" }] });
  });
});

describe("a promise to remember", () => {
  const about = { kept: false, dropped: 0, mayWrite: true, asked: "please remember my test is on thursday", hasNotes: false };
  const live = "I'll remember. Thursday's maths test, noted on my crystal. Tell me the topic when you've got a minute.";
  it("is only made when there is a note", () => {
    expect(honest(live, { ...about, kept: true })).toBe(live);
    expect(honest(live, about)).toBe("Tell me the topic when you've got a minute. I haven't managed to write that down. Can you tell me once more?");
    expect(honest("I won\u2019t forget.", { ...about, dropped: 1 })).toContain("one to keep for yourself");
    expect(honest(live, { ...about, mayWrite: false })).toContain("switched off");
  });
  it("leaves other talk alone", () => {
    for (const t of ["Do you remember the gull?", "Remember to eat.", "I remember nothing."]) expect(honest(t, about)).toBe(t);
    expect(honest(live, { ...about, asked: "ok", hasNotes: true })).toBe(live);
  });
});

describe("a Finiboo's notes", () => {
  it("knows the same day out told in other words", () => {
    const b = add(add(empty, at(28), exam), at(28), { ...exam, text: "Takes a maths test" });
    expect(kept(b, at(28)).map((x) => x.text)).toEqual(["Takes a maths test"]);
  });
  it("asks how it went once the day is over, and only once", () => {
    const b = add(empty, at(28), exam);
    expect(toAsk(b, at(31, 23))).toBeUndefined();
    expect(toAsk(b, at(32, 8))?.ask).toBe("How did maths go?");
    expect(toAsk(markAsked(b, b.notes[0].id, at(32, 8)), at(32, 9))).toBeUndefined();
  });
  it("tells how far off a day is", () => {
    const b = add(empty, at(28), exam), [e] = b.notes;
    expect(readOut(e, at(28))).toContain("on Thursday, in 3 days");
    expect(readOut(e, at(31))).toContain("TODAY");
    expect(readOut(e, at(32))).toContain("yesterday, and you haven't heard");
    expect(weekAhead(at(28))).toMatch(/^today is Monday 2026-12-28, Tuesday 2026-12-29/);
  });
  it("lets go of what is stale, and keeps the rest", () => {
    const b = add(add(add(empty, at(28), exam), at(28), { do: "keep", kind: "now", text: "Rehearsing a play" }), at(28), { do: "keep", kind: "fact", text: "Hates olives" });
    expect(kept(b, at(28) + 16 * DAY)).toHaveLength(3);

    expect(kept(b, at(28) + 18 * DAY)).toHaveLength(2);
    expect(kept(b, at(28) + 60 * DAY).map((x) => x.text)).toEqual(["Hates olives"]);
  });
  it("doesn't write the same thing twice, and crosses out by number", () => {
    const b = add(add(empty, at(28), { do: "keep", kind: "fact", text: "Hates olives" }), at(29), { do: "keep", kind: "fact", text: "hates olives." });
    expect(kept(b, at(29))).toHaveLength(1);
    expect(kept(add(b, at(29), { do: "drop", n: 1 }), at(29))).toEqual([]);
  });
  it("leaves none of the words of a deleted note, and other devices can't bring it back", () => {
    const b = add(empty, at(28), exam), gone = forget(b, b.notes[0].id, at(29));
    expect(JSON.stringify(gone)).not.toContain("maths");
    for (const both of [joinBooks(gone, b, at(29)), joinBooks(b, gone, at(29))]) expect(kept(both, at(29))).toEqual([]);
    expect(kept(joinBooks({ notes: [], cleared: at(29) }, b, at(30)), at(30))).toEqual([]);
  });
  it("takes the newer of two corrections, and drops a question that may no longer fit", () => {
    const b = add(empty, at(28), exam), fixed = correct(b, b.notes[0].id, "Has a physics exam", at(29));
    const [x] = kept(joinBooks(b, fixed, at(29)), at(29));
    expect(x).toMatchObject({ text: "Has a physics exam", day: "2026-12-31" });
    expect(x.ask).toBeUndefined();
  });
  it("reads a damaged store without falling over", () => {
    expect(cleanBook({ notes: [null, { id: "a" }, { id: "b", kind: "day", text: "x", at: 1, edited: 1 }] })).toEqual({ notes: [], confessed: undefined, cleared: undefined });
    expect(spelled({ b: 1, a: { d: 1, c: undefined } })).toBe(spelled({ a: { d: 1 }, b: 1 }));
  });
});
