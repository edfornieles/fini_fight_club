import { afterEach, beforeEach, expect, it, describe, vi } from "vitest";
// @ts-expect-error plain JS, a Vercel function
import handler from "../../api/errand.js";
// @ts-expect-error plain JS
import { runTool, uberLink } from "../../api/_lib/errands.js";

const place = { name: "Somerset House", display_name: "Somerset House, Strand, London, WC2R 1LA", lat: "51.511", lon: "-0.117" };
const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
const show = (time: string, over = {}) => ({ cinema_id: 7, film_ids: [2], starts_at: `${day}T${time}:00+00:00`, sold_out: false, booking_link: `https://cinema.example/${time}`, chain: "Odd", ...over });
let user: object | null;
let adult: object[];
let turns: object[][];
let asked: { url: string; body?: any }[];
let answers: Record<string, unknown>;

beforeEach(() => {
  user = { email: "Ed@x.com", email_confirmed_at: "2026" };
  adult = [{ adult: true }];
  asked = [];
  answers = {
    "nominatim.openstreetmap.org/search": [place],
    "/v5/films": { data: [{ id: 1, title: "Moon", showtimes_count: 1 }, { id: 2, title: "Moon", showtimes_count: 90 }] },
    "/v5/cinemas": { data: [{ id: 7, name: "The Curzon" }] },
    "/v5/showtimes": { data: [show("20:30"), show("18:00"), show("19:00", { sold_out: true }), show("21:00", { booking_link: "javascript:alert(1)" }), show("12:00")] },
  };
  for (const [k, v] of Object.entries({ ANTHROPIC_API_KEY: "k", FINI_ERRAND_EMAILS: "ed@x.com", SHOWTIMES_API_KEY: "s", VITE_SUPABASE_URL: "https://sb.example" })) vi.stubEnv(k, v);
  vi.stubGlobal("fetch", async (input: string, init?: { body?: string }) => {
    const url = String(input);
    asked.push({ url, body: init?.body && JSON.parse(init.body) });
    if (url.includes("/auth/v1/user")) return new Response(JSON.stringify(user ?? {}), { status: user ? 200 : 401 });
    if (url.includes("/rest/v1/fini_adults")) return new Response(JSON.stringify(adult));
    if (url.includes("api.anthropic.com")) return new Response(JSON.stringify({ content: turns.shift() }));
    const hit = Object.keys(answers).find((k) => url.includes(k));
    return hit ? new Response(JSON.stringify(answers[hit])) : new Response("", { status: 500 });
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

async function ask(text = "hi", headers: object = { authorization: "Bearer t" }) {
  let status = 0, out: any;
  const res = { setHeader() {}, status(s: number) { status = s; return this; }, json(j: unknown) { out = j; return this; } };
  await handler({ method: "POST", headers, body: { fini: { name: "Pip" }, history: [{ role: "user", text }] } }, res);
  return { status, out };
}

describe("errands", () => {
  it("only works for people on the list, checked with Supabase", async () => {
    turns = [];
    expect((await ask("hi", {})).status).toBe(403);
    user = null;
    expect((await ask()).status).toBe(403);
    user = { email: "other@x.com", email_confirmed_at: "2026" };
    expect((await ask()).status).toBe(403);
    user = { email: "ed@x.com" };
    expect((await ask()).status).toBe(403);
    vi.stubEnv("FINI_ERRAND_EMAILS", "");
    user = { email: "", email_confirmed_at: "2026" };
    expect((await ask()).status).toBe(403);
    expect(asked.some((a) => a.url.includes("anthropic"))).toBe(false);
  });
  it("only works for adults", async () => {
    turns = [];
    for (const rows of [[], [{ adult: false }], [{ adult: "true" }]]) {
      adult = rows;
      expect(await ask()).toEqual({ status: 403, out: { error: "adults only" } });
    }
    expect(asked.some((a) => a.url.includes("anthropic"))).toBe(false);
  });
  it("gets an Uber ready without booking it", async () => {
    turns = [[{ type: "tool_use", id: "a", name: "get_ride", input: { to: "somerset house" } }], [{ type: "text", text: "Your car is ready to check!" }]];
    const { status, out } = await ask("uber to somerset house");
    expect(status).toBe(200);
    expect(out.text).toBe("Your car is ready to check!");
    const q = new URL(out.cards[0].url);
    expect(q.origin + q.pathname).toBe("https://m.uber.com/ul/");
    expect(q.searchParams.get("pickup")).toBe("my_location");
    expect(q.searchParams.get("dropoff[latitude]")).toBe("51.511");
    const last = asked.filter((a) => a.url.includes("anthropic")).at(-1)!.body.messages.at(-1);
    expect(last.content[0]).toMatchObject({ type: "tool_result", tool_use_id: "a" });
    expect(last.content[0].content).toContain("not booked");
  });
  it("offers only showings you can really book, in the right window", async () => {
    const { card } = await runTool("find_cinema", { film: "Moon", near: "Soho", date: day, after: "17:00" }, process.env);
    expect(card.times.map((t: any) => t.time)).toEqual(["18:00", "20:30"]);
    expect(card.times[0]).toEqual({ time: "18:00", cinema: "The Curzon", url: "https://cinema.example/18:00" });
    expect(asked.find((a) => a.url.includes("/showtimes"))!.url).toContain("film_id=2");
  });
  it("says so when something is missing or down", async () => {
    expect((await runTool("find_cinema", { film: "Moon", near: "Soho", date: day }, {})).say).toContain("aren't connected");
    answers["nominatim.openstreetmap.org/search"] = [];
    expect((await runTool("get_ride", { to: "nowhere" }, {})).card).toBeUndefined();
    delete answers["nominatim.openstreetmap.org/search"];
    expect((await runTool("get_ride", { to: "x" }, {})).say).toContain("didn't work");
  });
  it("stops if the model keeps calling tools", async () => {
    turns = Array.from({ length: 9 }, () => [{ type: "tool_use", id: "a", name: "nope", input: {} }]);
    expect((await ask()).out.text).toContain("muddle");
    expect(turns).toHaveLength(5);
  });
  it("escapes odd place names", () => {
    expect(uberLink({ name: "A&B #1", address: "x", lat: 1, lng: 2 }, "")).toContain("A%26B%20%231");
  });
});
