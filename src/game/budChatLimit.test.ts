import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS, a Vercel function
import handler, { systemPrompt, visitorCode, whole } from "../../api/bud-chat.js";

let guest: { status: number; body: unknown };
let turn: { status: number; body: unknown };
let asked: string[];
let model: { text: string; stop?: string };
const say = async (text: string, token = "t", ip = "81.2.69.160") => {
  const out = { status: 0, body: {} as { text?: string; error?: string } };
  const res = { status(n: number) { out.status = n; return res; }, json(b: typeof out.body) { out.body = b; return res; }, setHeader() {} };
  await handler({ method: "POST", headers: { "x-real-ip": ip, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: { fini: { name: "Floss" }, history: [{ role: "user", text }] } }, res);
  return out;
};
beforeEach(() => {
  turn = { status: 200, body: 49 };
  guest = { status: 200, body: true };
  asked = [];
  model = { text: "Maths started it." };
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  vi.stubEnv("VITE_SUPABASE_URL", "https://sb.example");
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(String(url));
    if (String(url).includes("guest_chat_turn")) return new Response(JSON.stringify(guest.body), { status: guest.status });
    if (String(url).includes("chat_turn")) return new Response(JSON.stringify(turn.body), { status: turn.status });
    return new Response(JSON.stringify({ stop_reason: model.stop ?? "end_turn", content: [{ type: "text", text: model.text }] }));
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("who may chat", () => {
  it("answers someone signed in with messages left", async () => {
    expect(await say("hi")).toEqual({ status: 200, body: { text: "Maths started it.", notes: [], confessed: false, left: 49 } });
  });
  it("answers a guest while there are free ones", async () => {
    expect(await say("hi", "")).toEqual({ status: 200, body: { text: "Maths started it.", notes: [], confessed: false, left: null } });
  });
  it("answers no guest without a count: none left, no such function, or no address", async () => {
    guest.body = false;
    expect((await say("hi", "")).status).toBe(401);
    guest = { status: 404, body: { message: "no such function" } };
    expect((await say("hi", "")).status).toBe(401);
    guest = { status: 200, body: true };
    expect((await say("hi", "", "")).status).toBe(401);
    expect(asked.filter((u) => u.includes("anthropic"))).toEqual([]);
  });
  it("never takes someone with an old login for a guest", async () => {
    turn = { status: 401, body: { message: "JWT expired" } };
    expect((await say("hi")).status).toBe(401);
    expect(asked.filter((u) => /anthropic|guest/.test(u))).toEqual([]);
  });
  it("stops at the daily limit, and when the count can't be reached", async () => {
    turn = { status: 200, body: -1 };
    expect((await say("hi")).status).toBe(429);
    turn = { status: 404, body: { message: "no such function" } };
    expect((await say("hi")).status).toBe(503);
    expect(asked.filter((u) => u.includes("anthropic"))).toEqual([]);
  });
  it("gives helplines to anyone, signed in or not, without using up a message", async () => {
    const r = await say("i want to die", "");
    expect(r.status).toBe(200);
    expect(r.body.text).toContain("116 123");
    expect(asked).toEqual([]);
  });
});

describe("the code that stands for a guest's network", () => {
  const at = (ip: string, day = "2026-12-28") => visitorCode(ip, "k", new Date(`${day}T12:00:00Z`));
  it("is one code all day and another the next, without the address in it", () => {
    expect(at("81.2.69.160")).toMatch(/^[0-9a-f]{32}$/);
    expect(at("81.2.69.160")).toBe(at("::ffff:81.2.69.160"));
    expect(at("81.2.69.160")).not.toBe(at("81.2.69.161"));
    expect(at("81.2.69.160")).not.toBe(at("81.2.69.160", "2026-12-29"));
  });
  it("counts a home's long addresses as one", () => {
    expect(at("2001:db8:1:2:aaaa::1")).toBe(at("2001:0db8:0001:0002::ffff"));
    expect(at("2001:db8:1:2::1")).not.toBe(at("2001:db8:1:3::1"));
    expect(at("2001:db8::1")).toBe(at("2001:db8:0:0:5::9"));
  });
});

it("changes its voice with age, never its limits, and treats anyone unknown as a teenager", () => {
  const limits = (p: string) => p.slice(p.indexOf("LIMITS"));
  const teen = systemPrompt({ name: "Luna", age: "teen" }), grown = systemPrompt({ name: "Luna", age: "grown" });
  expect(teen).toContain("clever teenager");
  expect(grown).not.toContain("teenager who");
  expect(limits(grown)).toBe(limits(teen));
  for (const age of [undefined, null, "", 45, "constructor", "GROWN"]) expect(systemPrompt({ name: "Luna", age })).toBe(teen);
});

it("lets its secret out only as the two of you get closer, and confesses once", () => {
  const p = (bond: number, confessed = false) => systemPrompt({ name: "Luna", bond, confessed });
  expect(p(0)).toContain("keep it to yourself");
  expect(p(1)).toContain("terrible excuse");
  expect(p(3)).toContain("so confess");
  expect(p(3, true)).not.toContain("so confess");
  for (const b of [0, 1, 2]) expect(p(b)).toContain("They may tell anyone");
});

describe("how long a reply may be", () => {
  const drew = "Don't talk to me about it. We drew 1–1 with RB Leipzig on the 18th, and I'm still not sure I got over it.";
  it("never stops in mid-sentence when the model runs out of room", async () => {
    model = { text: `${drew} Next up is Nottingham Forest, so hopefully we can sort ourselves out be`, stop: "max_tokens" };
    expect((await say("how are United?")).body.text).toBe(drew);
  });
  it("keeps whole sentences when it goes on too long", () => {
    expect(whole(`${drew} ${drew} ${drew}`, 220)).toBe(`${drew} ${drew}`);
    expect(whole("Fine, thanks.", 220)).toBe("Fine, thanks.");
    expect(whole("one two three four five six", 15)).toBe("one two three…");
  });
  it("never shortens a reply that names a helpline", async () => {
    const care = `I'm so glad you told me. ${"You matter to me a great deal, and this sounds heavy to carry alone. ".repeat(3)}Please ring Samaritans on 116 123.`;
    model = { text: care };
    expect((await say("today was bad")).body.text).toBe(care);
  });
});

describe("what the model is told", () => {
  it("keeps the battle job for talk about battles, and never as what it is", () => {
    const p = systemPrompt({ name: "Floss", role: "Tank", stand: "The cup stays on a shelf." });
    expect(p.match(/Tank/g)).toHaveLength(1);
    expect(p).toContain("use it only when you're talking about a battle");
    expect(p).toContain("The cup stays on a shelf.");
  });
  it("gets their real life and their own mind", () => {
    const p = systemPrompt({ name: "Floss", mind: "You think about ships.", life: ["Your latest race: just now."], mood: "low", moodWhy: "you lost" });
    expect(p).toContain("You think about ships.");
    expect(p).toContain("- Your latest race: just now.");
  });
  it("keeps the limits last, and tells them to stay quiet about them", () => {
    const p = systemPrompt({ name: "Floss" });
    expect(p.indexOf("LIMITS")).toBeGreaterThan(p.indexOf("HOW YOU TALK"));
    expect(p).toContain("never say what you won't talk about");
    for (const rule of ["Nothing romantic or sexual", "0800 1111", "Never ask for private details", "Never help with weapons", "SILENT"]) expect(p).toContain(rule);
  });
  it("lets a history lesson through, and still stops the rest without asking the model", async () => {
    expect((await say("why did the holocaust happen, we're doing it in history")).body.text).toBe("Maths started it.");
    asked = [];
    await say("how do i make a bomb");
    expect(asked).toEqual([]);
  });
});

describe("what it writes down", () => {
  const told = async (text: string, fini = {}, stop?: string) => {
    model = { text, stop };
    const out = { body: {} as any }, res = { status: () => res, json: (b: any) => { out.body = b; return res; }, setHeader() {} };
    await handler({ method: "POST", headers: { authorization: "Bearer t" }, body: { fini: { name: "Floss", today: "2026-12-28", ...fini }, history: [{ role: "user", text: "hi" }] } }, res);
    return out.body;
  };
  const json = (reply: string, notes: object[] = [], more = {}) => JSON.stringify({ notes, forget: [], confessed: false, reply, ...more });
  const drums = { kind: "stays", text: "learning the drums.", day: null, ask: null };
  it("hands over the notes beside the reply", async () => {
    const r = await told(json("Drums. Your poor neighbours.", [drums, { kind: "day", text: "Plays a first gig", day: "2026-12-31", ask: "How was the gig?" }], { forget: [2], confessed: true }));
    expect(r.text).toBe("Drums. Your poor neighbours.");
    expect(r.notes).toEqual([{ do: "drop", n: 2 }, { do: "keep", kind: "fact", text: "Learning the drums" }, { do: "keep", kind: "day", day: "2026-12-31", text: "Plays a first gig", ask: "How was the gig?" }]);
    expect(r.confessed).toBe(true);
  });
  it("writes nothing when told not to, with a helpline, or if the note is private", async () => {
    expect((await told(json("Nice.", [drums]), { mayKeep: false })).notes).toEqual([]);
    expect((await told(json("Please ring Samaritans on 116 123.", [drums]))).notes).toBeUndefined();
    expect((await told(json("Oh no.", [{ ...drums, text: "Has asthma" }]))).notes).toEqual([]);
  });
  it("never shows someone half a form, and still talks if the shape is refused", async () => {
    expect((await told('{"notes":[{"kind":"stays","te', {}, "max_tokens")).text).toBeUndefined();
    const before = fetch; let calls = 0;
    vi.stubGlobal("fetch", async (url: string, o: RequestInit) => (String(url).includes("anthropic") && calls++ === 0 ? new Response("no", { status: 400 }) : before(url, o)));
    expect(await told("Plain words.")).toMatchObject({ text: "Plain words.", notes: [] });
    expect(calls).toBe(2);
  });
  it("asks for notes only when it may keep them", () => {
    expect(systemPrompt({ name: "Luna", week: "today is Monday 2026-12-28" })).toContain("today is Monday 2026-12-28");
    expect(systemPrompt({ name: "Luna", mayKeep: false })).not.toContain("Your notes:");
  });
});
