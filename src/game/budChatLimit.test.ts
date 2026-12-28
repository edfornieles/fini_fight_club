import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS, a Vercel function
import handler, { systemPrompt, whole } from "../../api/bud-chat.js";

let turn: { status: number; body: unknown };
let asked: string[];
let model: { text: string; stop?: string };
const say = async (text: string, token = "t") => {
  const out = { status: 0, body: {} as { text?: string; error?: string } };
  const res = { status(n: number) { out.status = n; return res; }, json(b: typeof out.body) { out.body = b; return res; }, setHeader() {} };
  await handler({ method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {}, body: { fini: { name: "Floss" }, history: [{ role: "user", text }] } }, res);
  return out;
};
beforeEach(() => {
  turn = { status: 200, body: 49 };
  asked = [];
  model = { text: "Maths started it." };
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  vi.stubEnv("VITE_SUPABASE_URL", "https://sb.example");
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(String(url));
    if (String(url).includes("chat_turn")) return new Response(JSON.stringify(turn.body), { status: turn.status });
    return new Response(JSON.stringify({ stop_reason: model.stop ?? "end_turn", content: [{ type: "text", text: model.text }] }));
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("who may chat", () => {
  it("answers someone signed in with messages left", async () => {
    expect(await say("hi")).toEqual({ status: 200, body: { text: "Maths started it.", remember: null, left: 49 } });
  });
  it("asks nobody signed out to pay for the model", async () => {
    expect((await say("hi", "")).status).toBe(401);
    turn = { status: 401, body: { message: "JWT expired" } };
    expect((await say("hi")).status).toBe(401);
    expect(asked.filter((u) => u.includes("anthropic"))).toEqual([]);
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

it("changes its voice with age, never its limits, and treats anyone unknown as a teenager", () => {
  const limits = (p: string) => p.slice(p.indexOf("LIMITS"));
  const teen = systemPrompt({ name: "Luna", age: "teen" }), grown = systemPrompt({ name: "Luna", age: "grown" });
  expect(teen).toContain("clever teenager");
  expect(grown).not.toContain("teenager who");
  expect(limits(grown)).toBe(limits(teen));
  for (const age of [undefined, null, "", 45, "constructor", "GROWN"]) expect(systemPrompt({ name: "Luna", age })).toBe(teen);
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
