import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS, a Vercel function
import handler, { systemPrompt } from "../../api/bud-chat.js";

let turn: { status: number; body: unknown };
let asked: string[];
const say = async (text: string, token = "t") => {
  const out = { status: 0, body: {} as { text?: string; error?: string } };
  const res = { status(n: number) { out.status = n; return res; }, json(b: typeof out.body) { out.body = b; return res; }, setHeader() {} };
  await handler({ method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {}, body: { fini: { name: "Floss" }, history: [{ role: "user", text }] } }, res);
  return out;
};
beforeEach(() => {
  turn = { status: 200, body: 49 };
  asked = [];
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  vi.stubEnv("VITE_SUPABASE_URL", "https://sb.example");
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(String(url));
    if (String(url).includes("chat_turn")) return new Response(JSON.stringify(turn.body), { status: turn.status });
    return new Response(JSON.stringify({ content: [{ type: "text", text: "Maths started it." }] }));
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("who may chat", () => {
  it("answers someone signed in with messages left", async () => {
    expect(await say("hi")).toEqual({ status: 200, body: { text: "Maths started it.", remember: null } });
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

it("talks to people of 14 and over", () => {
  const p = systemPrompt({ name: "Floss" });
  expect(p).toContain("14 or older");
  expect(p).not.toMatch(/6-year-old|grown-up|children/);
});
