import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS, a Vercel function
import handler, { makeToken, readToken } from "../../api/letters.js";

type Call = { url: string; method: string; body: Record<string, unknown>; headers: Record<string, string> };
let calls: Call[], fails: string[];
const post = async (body?: unknown, method = "POST") => {
  const out = { status: 0, body: {} as Record<string, unknown> };
  const res = { status(n: number) { out.status = n; return res; }, json(b: typeof out.body) { out.body = b; return res; }, setHeader() {} };
  await handler({ method, body }, res);
  return out.status;
};
beforeEach(() => {
  calls = []; fails = [];
  vi.stubEnv("RESEND_API_KEY", "k");
  vi.stubEnv("LETTERS_SEGMENT", "seg");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string, init: { method: string; body: string; headers: Record<string, string> }) => {
    calls.push({ url, method: init.method, body: JSON.parse(init.body), headers: init.headers });
    return new Response("{}", { status: fails.includes(init.method) ? 500 : 200 });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe("asking for letters", () => {
  it("sends one email and puts nobody on the list yet", async () => {
    expect(await post({ email: "  Sam@Example.com ", old: true })).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].body.to).toEqual(["sam@example.com"]);
  });
  it("joins with the link from that email", async () => {
    await post({ email: "sam@example.com", old: true });
    const yes = /letters#(\S+)/.exec(String(calls[0].body.text))![1];
    expect(String(calls[0].body.html)).toContain(yes);
    calls = [];
    expect(await post({ yes })).toBe(200);
    expect(calls[0]).toMatchObject({ url: "https://api.resend.com/contacts", body: { email: "sam@example.com", unsubscribed: false, segments: [{ id: "seg" }] } });
    expect(calls[1]).toMatchObject({ url: "https://api.resend.com/contacts/sam%40example.com", method: "PATCH", body: { unsubscribed: false } });
  });
  it("asks for the same email all day, so an address can't be flooded", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-05T09:00:00Z") });
    await post({ email: "sam@example.com", old: true });
    vi.setSystemTime(new Date("2027-01-05T21:00:00Z"));
    await post({ email: "sam@example.com", old: true });
    vi.setSystemTime(new Date("2027-01-06T09:00:00Z"));
    await post({ email: "sam@example.com", old: true });
    const [a, b, c] = calls.map((x) => x.headers["Idempotency-Key"]);
    expect(b).toBe(a);
    expect(calls[1].body).toEqual(calls[0].body);
    expect(c).not.toBe(a);
    expect(a).not.toContain("sam");
  });
  it("turns away what isn't an address, and anyone who hasn't ticked the age", async () => {
    for (const email of ["", "nope", "a b@c.de", "a@b.co, x@y.co", `${"x".repeat(250)}@b.co`, null]) expect(await post({ email, old: true })).toBe(400);
    expect(await post({ email: "sam@example.com" })).toBe(400);
    expect(await post(undefined)).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it("won't take a link that was changed, made elsewhere or is over three days old", async () => {
    const now = Date.now(), good = makeToken("sam@example.com", "k", now);
    expect(readToken(good, "k", now + 2.9 * 864e5)).toBe("sam@example.com");
    expect(readToken(good, "k", now + 3.1 * 864e5)).toBeNull();
    const [, mark] = good.split("."), other = makeToken("eve@example.com", "k", now).split(".")[0];
    for (const yes of [`${other}.${mark}`, makeToken("sam@example.com", "x"), "nonsense", ".", 5, {}]) expect(await post({ yes })).toBe(410);
    expect(calls).toHaveLength(0);
  });
  it("says so when it doesn't work, and stays shut until it's set up", async () => {
    fails = ["POST"];
    expect(await post({ email: "sam@example.com", old: true })).toBe(502);
    fails = ["PATCH"];
    expect(await post({ yes: makeToken("sam@example.com", "k") })).toBe(502);
    vi.stubEnv("LETTERS_SEGMENT", "");
    expect(await post({ email: "sam@example.com", old: true })).toBe(503);
    expect(await post({}, "GET")).toBe(405);
  });
});
