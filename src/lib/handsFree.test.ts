import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HandsFree, QUIET_MS, type Phase, type Rec } from "./handsFree";

type Fake = Rec & { aborted: boolean };
let opened: Fake[], phases: Phase[], said: string[], ended: string[], talk: HandsFree;
const last = () => opened[opened.length - 1];
/** Someone says this, and the browser closes the microphone after it. */
const speak = (words: string, confidence = 0.9) => { vi.advanceTimersByTime(1500); last().onresult!({ results: [[{ transcript: words, confidence }]] }); last().onend!(); };
const silence = (ms = 7000, error = "no-speech") => { vi.advanceTimersByTime(ms); last().onerror!({ error }); last().onend!(); vi.advanceTimersByTime(300); };

beforeEach(() => {
  vi.useFakeTimers();
  opened = []; phases = []; said = []; ended = [];
  talk = new HandsFree({
    make: () => { const r = { start() {}, stop() {}, abort() { r.aborted = true; }, aborted: false } as unknown as Fake; opened.push(r); return r; },
    onPhase: (p) => phases.push(p), onHeard: () => {}, onSay: (w) => said.push(w), onEnd: (w) => ended.push(w),
  });
  talk.start();
});
afterEach(() => vi.useRealTimers());

describe("a conversation by voice", () => {
  it("goes back and forth on one press, and doesn't listen while the answer is read", () => {
    speak("how was your race");
    expect(said).toEqual(["how was your race"]);
    expect(phases.at(-1)).toBe("waiting");
    vi.advanceTimersByTime(20000);
    expect(opened).toHaveLength(1);
    talk.resume();
    expect(phases.at(-1)).toBe("hearing");
    speak("why");
    expect(said).toEqual(["how was your race", "why"]);
    expect(ended).toEqual([]);
  });
  it("waits for the rest of a half sentence, and sends it as one", () => {
    speak("I think that");
    expect(said).toEqual([]);
    speak("dreams are real");
    expect(said).toEqual(["I think that dreams are real"]);
  });
  it("sends a half sentence that nobody finishes", () => {
    speak("I like it because");
    silence();
    expect(said).toEqual(["I like it because"]);
  });
  it("ignores hums and mumbling it isn't sure of", () => {
    speak("hmm"); vi.advanceTimersByTime(300);
    speak("something on the telly", 0.2); vi.advanceTimersByTime(300);
    expect(said).toEqual([]);
    speak("hello", 0); // Safari doesn't say how sure it is
    expect(said).toEqual(["hello"]);
  });
  it("switches itself off when nobody talks", () => {
    for (let i = 0; i < 10 && talk.on; i++) silence();
    expect(ended).toEqual(["quiet"]);
    expect(vi.getTimerCount()).toBe(0);
    expect(QUIET_MS).toBeLessThanOrEqual(30000);
  });
  it("stops at once on a press, and nothing half heard gets through", () => {
    const r = last(), end = r.onend!, result = r.onresult!;
    result({ results: [[{ transcript: "never mi" }]] });
    talk.stop();
    end();
    talk.resume();
    expect(r.aborted).toBe(true);
    expect([said, ended, opened.length]).toEqual([[], [], 1]);
    expect(phases.at(-1)).toBe("off");
  });
  it("says why when the microphone is blocked, and gives up on a browser that won't listen", () => {
    last().onerror!({ error: "not-allowed" }); last().onend!();
    expect(ended).toEqual(["not-allowed"]);
    talk.start();
    for (let i = 0; i < 4; i++) silence(10, "network");
    expect(ended).toEqual(["not-allowed", "network"]);
  });
});
