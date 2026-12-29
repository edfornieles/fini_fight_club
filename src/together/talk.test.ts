import { describe, expect, it } from "vitest";
import { nextQuestion, type Note, QUESTIONS, seenBy, waitingOn, wrongWith } from "./talk";

const n = (id: string, seat: number, kind: Note["kind"], text: string, at: number, to?: string): Note => ({ id, seat, kind, text, at, to });
describe("talking to each other", () => {
  const ask = n("q", 0, "ask", "boat", 2), theirs = n("a", 1, "answer", "Gary", 3, "q"), mine = n("b", 0, "answer", "Sinky", 4, "q");
  it("keeps a friend's answer back until you've given yours", () => {
    const before = seenBy([n("s", 1, "say", "hi", 1), ask, theirs], 0, 2);
    expect(before.map((i) => i.kind)).toEqual(["say", "ask"]);
    expect(before[1]).toMatchObject({ open: true, all: false, answers: [{ seat: 1, text: null }] });
    expect(seenBy([ask, theirs, mine], 0, 2)[0]).toMatchObject({ open: false, all: true, answers: [{ text: "Sinky" }, { text: "Gary" }] });
  });
  it("has one question at a time for each of you", () => {
    expect(waitingOn([ask, theirs], 0)?.id).toBe("q");
    expect(waitingOn([ask, theirs], 1)).toBeUndefined();
  });
  it("asks everything once before repeating, and asks who did it only when it's upset", () => {
    const notes: Note[] = [];
    for (let i = 0; i < Object.keys(QUESTIONS).length; i++) notes.push(n(`q${i}`, 0, "ask", nextQuestion("p", notes, "calm"), i));
    expect(new Set(notes.map((x) => x.text)).size).toBe(Object.keys(QUESTIONS).length);
    expect(nextQuestion("p", [], "frazzled")).toBe("fault");
    expect(nextQuestion("p", [n("x", 0, "ask", "fault", 1)], "frazzled")).not.toBe("fault");
  });
  it("refuses links and numbers, and lets ordinary talk through", () => {
    for (const t of ["", "  ", "x".repeat(301), "see https://a.b", "www.x.y", "try foo.com", "me@home.org", "ring 07700 900 123", "+44 7700 900123"]) expect(wrongWith(t)).not.toBe("");
    for (const t of ["ok.so what", "we won 3-0 in 2026!", "meet at 10.30", "it cost £1,250.00", "hmm...com on"]) expect(wrongWith(t)).toBe("");
  });
});
